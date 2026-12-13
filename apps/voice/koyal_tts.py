"""Plivo's Koyal voice over its realtime websocket (TTS_PROVIDER=plivo).

Pipecat 1.12 has no Plivo TTS service, so this is ours, written to the protocol at
plivo.com/docs/models/text-to-speech/api/realtime. One socket per call, one
`context_id` per reply. A failure is only reported here: resilience.py moves the
call to TTS_FALLBACK_PROVIDER and asks for the reply again.

Audio is asked for as PCM at the pipeline's own rate (8kHz on a phone call), so
nothing is resampled; the Plivo serializer makes the mu-law. Error text from the
provider is never logged, only its code: it can echo credentials.
"""

from __future__ import annotations

import asyncio
import base64
import json
import re
import time
from collections.abc import AsyncGenerator
from dataclasses import dataclass
from typing import NamedTuple

from loguru import logger
from pipecat.frames.frames import Frame, TTSAudioRawFrame, TTSStoppedFrame
from pipecat.services.settings import TTSSettings
from pipecat.services.tts_service import TextAggregationMode, WebsocketTTSService
from websockets.protocol import State

MEERA_VOICE_ID = "6uWzc4xFj31t4jNJUaED"


class Voice(NamedTuple):
    """One of the voices a customer can choose in the Studio."""

    voice_id: str
    gender: str


# Plivo's own Hindi voices, read from its voice list on 2026-12-13; each speaks Hindi and
# English, so one voice carries a Hinglish call. The names are ours and never change, because
# an agent stores the name: Plivo's ids can be replaced without a customer's agent breaking.
VOICES = {
    "meera": Voice(MEERA_VOICE_ID, "female"),
    "ritika": Voice("Hiqcy02wuf8a4sCMcdNO", "female"),
    "aman": Voice("OmziUEKO4d83QuGMo3bP", "male"),
}
DEFAULT_VOICE = "meera"


def voice_id_for(name: str | None) -> str:
    """The id to speak with. An unknown name falls back to the default rather than failing:
    a voice retired by Plivo must not stop a call."""
    # str(): the name arrives over the network from the Studio, so it is not trusted to be
    # a string at all. A number or an object must not stop the call from starting.
    chosen = VOICES.get(str(name or "").strip().lower())
    return (chosen or VOICES[DEFAULT_VOICE]).voice_id
MODEL_ID = "koyal-v1"
LANGUAGES = ("auto", "en-US", "en-GB", "en-IN", "en-AU", "hi", "bn", "ta", "te", "mr", "gu", "kn")
MIN_PACE, MAX_PACE = 0.7, 1.2
BASE_URL = "wss://api.plivo.com"
CONNECT_TIMEOUT_SECS = 3.0


def parse_audio_frame(data: bytes) -> tuple[str, bytes] | None:
    """[2 bytes id length, little-endian][context_id][audio]. None if it is not that."""
    if len(data) < 2:
        return None
    end = 2 + int.from_bytes(data[:2], "little")
    if end == 2 or end > len(data):
        return None
    try:
        return data[2:end].decode(), data[end:]
    except UnicodeDecodeError:
        return None


@dataclass
class _Reply:
    context_id: str  # Pipecat's name for it
    sent_at: float
    first_audio_at: float | None = None
    finished: bool = False  # we have said there is no more text


class KoyalTTSService(WebsocketTTSService):
    def __init__(self, *, auth_id: str, auth_token: str, voice_id: str = MEERA_VOICE_ID,
                 pace: float = 1.0, language: str = "auto",
                 dictionary_id: str | None = None, base_url: str = BASE_URL, **kwargs):
        if not re.fullmatch(r"[A-Za-z0-9]+", auth_id):
            raise ValueError("PLIVO_AUTH_ID must be letters and digits only")
        if not MIN_PACE <= pace <= MAX_PACE:
            raise ValueError(f"PLIVO_TTS_PACE must be between {MIN_PACE} and {MAX_PACE}")
        if language not in LANGUAGES:
            raise ValueError(f"PLIVO_TTS_LANGUAGE must be one of {', '.join(LANGUAGES)}")
        super().__init__(
            push_start_frame=True,
            push_stop_frames=True,
            push_text_frames=True,
            pause_frame_processing=True,
            reconnect_on_error=False,  # resilience.py decides what follows a failure
            settings=TTSSettings(model=MODEL_ID, voice=voice_id, language=None),
            **kwargs,
        )
        self._url = f"{base_url.rstrip('/')}/v1/Account/{auth_id}/TTS/Realtime/"
        self._basic = base64.b64encode(f"{auth_id}:{auth_token}".encode()).decode()
        self._voice_id = voice_id
        self._pace = pace
        # Ours, not the settings' language: a per-turn retune meant for a multilingual
        # voice would name a language this voice refuses.
        self._language = language
        self._dictionary_id = dictionary_id
        self._replies: dict[str, _Reply] = {}  # by the id on the wire
        self._sent = 0
        self._receive_task: asyncio.Task | None = None

    def can_generate_metrics(self) -> bool:
        return True

    def first_message(self, wire_id: str, text: str) -> dict:
        message = {
            "type": "text", "context_id": wire_id, "text": text, "finish": False,
            "voice_id": self._voice_id, "model_id": MODEL_ID,
            "language": self._language, "pace": self._pace,
            "output_format": {"container": "raw", "encoding": "pcm_s16le",
                              "sample_rate": self.sample_rate or 8000},
        }
        if self._dictionary_id:
            message["pronunciation_dictionary_id"] = self._dictionary_id
        return message

    async def setup(self, setup):
        await super().setup(setup)
        # Ahead of the first reply. A failure here is met again, and reported, then.
        await self._connect()

    async def _connect(self):
        await super()._connect()
        await self._connect_websocket()

    async def _disconnect(self):
        await super()._disconnect()
        if self._receive_task:
            await self.cancel_task(self._receive_task)
            self._receive_task = None
        await self._disconnect_websocket()

    async def _connect_websocket(self) -> str | None:
        """Open the socket. Returns why it could not, without the provider's words."""
        if self._websocket and self._websocket.state is State.OPEN:
            return None
        try:
            async with asyncio.timeout(CONNECT_TIMEOUT_SECS):
                self._websocket = await self._websocket_connect(
                    self._url, additional_headers={"Authorization": f"Basic {self._basic}"})
        except Exception as e:  # noqa: BLE001
            self._websocket = None
            status = getattr(getattr(e, "response", None), "status_code", None)
            why = f"HTTP {status}" if status else type(e).__name__
            logger.warning(f"Koyal did not connect ({why})")
            return why
        if self._receive_task:
            await self.cancel_task(self._receive_task)
        self._receive_task = self.create_task(self._receive_messages())
        return None

    async def _disconnect_websocket(self):
        websocket, self._websocket = self._websocket, None
        self._replies.clear()
        if websocket:
            try:
                await websocket.close()
            except Exception as e:  # noqa: BLE001
                logger.debug(f"Koyal close failed ({type(e).__name__})")

    async def _send(self, message: dict):
        await self._websocket.send(json.dumps(message))

    def _open_reply(self, context_id: str) -> str | None:
        return next((wire for wire, r in self._replies.items()
                     if r.context_id == context_id and not r.finished), None)

    async def run_tts(self, text: str, context_id: str) -> AsyncGenerator[Frame | None, None]:
        why = await self._connect_websocket()
        if why:
            await self._give_up(context_id, f"Koyal unavailable ({why})")
            yield None
            return
        wire = self._open_reply(context_id)
        try:
            if wire is None:
                self._sent += 1
                wire = f"{context_id}-{self._sent}"  # an id is never used twice
                self._replies[wire] = _Reply(context_id, time.monotonic())
                await self._send(self.first_message(wire, text))
            else:
                await self._send({"type": "text", "context_id": wire, "text": text,
                                  "finish": False})
            if self._text_aggregation_mode == TextAggregationMode.SENTENCE:
                await self._send({"type": "flush", "context_id": wire})
            await self.start_tts_usage_metrics(text)
        except Exception as e:  # noqa: BLE001
            self._replies.pop(wire, None)
            await self._give_up(context_id, f"Koyal send failed ({type(e).__name__})")
        yield None

    async def flush_audio(self, context_id: str | None = None):
        wire = self._open_reply(context_id or self.get_active_audio_context_id())
        if wire and self._websocket:
            self._replies[wire].finished = True
            try:
                await self._send({"type": "text", "context_id": wire, "finish": True})
            except Exception as e:  # noqa: BLE001
                self._replies.pop(wire, None)
                await self._give_up(context_id, f"Koyal send failed ({type(e).__name__})")

    async def on_audio_context_interrupted(self, context_id: str):
        for wire, reply in list(self._replies.items()):
            if reply.context_id != context_id:
                continue
            del self._replies[wire]  # audio still on its way is dropped
            if self._websocket:
                try:
                    await self._send({"type": "cancel", "context_id": wire})
                except Exception as e:  # noqa: BLE001
                    logger.debug(f"Koyal cancel not sent ({type(e).__name__})")

    async def _give_up(self, context_id: str | None, why: str):
        if context_id and self.audio_context_available(context_id):
            await self.remove_audio_context(context_id)
        await self.push_error(error_msg=why)

    async def _receive_messages(self):
        websocket = self._websocket
        try:
            async for message in websocket:
                if isinstance(message, bytes):
                    await self._on_audio(message)
                else:
                    await self._on_event(message)
        except Exception as e:  # noqa: BLE001
            logger.debug(f"Koyal socket ended ({type(e).__name__})")
        if self._websocket is not websocket:
            return  # we closed it
        self._websocket = None
        owed = [r.context_id for r in self._replies.values()]
        self._replies.clear()
        # With nothing owed this is the idle close; the next reply reconnects.
        if owed:
            for context_id in owed:
                if self.audio_context_available(context_id):
                    await self.remove_audio_context(context_id)
            await self.push_error(error_msg="Koyal socket dropped during a reply")

    async def _on_audio(self, data: bytes):
        parsed = parse_audio_frame(data)
        reply = self._replies.get(parsed[0]) if parsed else None
        if not reply:
            return
        if reply.first_audio_at is None:
            reply.first_audio_at = time.monotonic()
            await self.stop_ttfb_metrics()
        await self.append_to_audio_context(reply.context_id, TTSAudioRawFrame(
            audio=parsed[1], sample_rate=self.sample_rate, num_channels=1,
            context_id=reply.context_id))

    async def _on_event(self, message: str):
        try:
            event = json.loads(message)
            kind, wire = event.get("type"), event.get("context_id")
        except (ValueError, AttributeError):
            logger.warning("Koyal sent a message that is not an event")
            return
        code = str(event.get("code"))[:40]
        if kind == "warning":
            logger.warning(f"Koyal warning: {code}")
            return
        reply = self._replies.pop(wire, None) if kind in ("done", "error") else None
        if kind == "error":
            if reply or wire is None:
                await self._give_up(reply.context_id if reply else None,
                                    f"Koyal error: {code}")
        elif reply:  # done
            ended = time.monotonic()
            first = reply.first_audio_at
            first_ms = round((first - reply.sent_at) * 1000) if first else None
            logger.info(
                f"Koyal reply ttfb_ms={event.get('ttfb_ms')} first_audio_ms={first_ms} "
                f"total_ms={round((ended - reply.sent_at) * 1000)} "
                f"characters={event.get('characters')}")
            if self.audio_context_available(reply.context_id):
                await self.append_to_audio_context(
                    reply.context_id, TTSStoppedFrame(context_id=reply.context_id))
                await self.remove_audio_context(reply.context_id)
