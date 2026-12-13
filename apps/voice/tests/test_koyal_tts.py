"""Plivo Koyal as a selectable voice, driven against a local stand-in for its websocket."""

import asyncio
import base64
import json

import koyal_tts
import main
import pytest
from loguru import logger
from pipecat.frames.frames import (
    BotStoppedSpeakingFrame,
    EndFrame,
    ErrorFrame,
    InterruptionFrame,
    TTSAudioRawFrame,
    TTSSpeakFrame,
    TTSStoppedFrame,
    TTSUpdateSettingsFrame,
)
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineParams, PipelineWorker
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor
from pipecat.services.settings import TTSSettings
from pipecat.services.smallest.tts import SmallestTTSService
from pipecat.transcriptions.language import Language
from pipecat.workers.runner import WorkerRunner
from websockets.asyncio.server import serve

MEERA = "6uWzc4xFj31t4jNJUaED"
TOKEN = "secret-token-value"


def audio_frame(context_id: str, audio: bytes) -> bytes:
    cid = context_id.encode()
    return len(cid).to_bytes(2, "little") + cid + audio


@pytest.fixture
def plivo_env(monkeypatch):
    for name in ("TTS_PROVIDER", "TTS_FALLBACK_PROVIDER", "TTS_VOICE_ID", "PLIVO_TTS_PACE",
                 "PLIVO_TTS_LANGUAGE", "PLIVO_TTS_DICTIONARY_ID"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("TTS_PROVIDER", "plivo")
    monkeypatch.setenv("PLIVO_AUTH_ID", "MAXXXXXXXXXXXXXXXXXX")
    monkeypatch.setenv("PLIVO_AUTH_TOKEN", TOKEN)


@pytest.mark.parametrize("data", [b"", b"\x01", b"\x05\x00abc", b"\x00\x00audio",
                                  b"\x02\x00\xff\xfeaudio"])
def test_a_malformed_binary_frame_is_dropped(data):
    assert koyal_tts.parse_audio_frame(data) is None


def test_a_binary_frame_splits_into_context_and_audio():
    assert koyal_tts.parse_audio_frame(audio_frame("c1", b"\x01\x02")) == ("c1", b"\x01\x02")


def test_plivo_is_built_with_meera_by_default(plivo_env):
    tts = main.build_tts()
    assert isinstance(tts, koyal_tts.KoyalTTSService)
    msg = tts.first_message("wire-1", "नमस्ते")
    assert msg["voice_id"] == MEERA
    assert msg["language"] == "auto" and msg["pace"] == 1.0
    assert "pronunciation_dictionary_id" not in msg


def test_plivo_settings_come_from_the_environment(plivo_env, monkeypatch):
    monkeypatch.setenv("TTS_VOICE_ID", "other")
    monkeypatch.setenv("PLIVO_TTS_PACE", "1.1")
    monkeypatch.setenv("PLIVO_TTS_LANGUAGE", "hi")
    monkeypatch.setenv("PLIVO_TTS_DICTIONARY_ID", "pd_1")
    msg = main.build_tts().first_message("w", "x")
    assert (msg["voice_id"], msg["pace"], msg["language"],
            msg["pronunciation_dictionary_id"]) == ("other", 1.1, "hi", "pd_1")


@pytest.mark.parametrize("name,value", [("PLIVO_AUTH_TOKEN", ""), ("PLIVO_TTS_PACE", "2"),
                                        ("PLIVO_TTS_LANGUAGE", "en"),
                                        ("PLIVO_AUTH_ID", "MA/../x?y")])
def test_bad_plivo_config_stops_startup(plivo_env, monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(SystemExit):
        main.build_tts()


def test_smallest_stays_smallest_and_can_back_plivo_up(plivo_env, monkeypatch):
    monkeypatch.setenv("SMALLEST_API_KEY", "k")
    monkeypatch.setenv("SMALLEST_VOICE_ID", "meher")
    monkeypatch.setenv("TTS_FALLBACK_PROVIDER", "smallest")
    _, services, _ = main.build_tts_stack()
    assert [type(s) for s in services] == [koyal_tts.KoyalTTSService, SmallestTTSService]
    monkeypatch.setenv("TTS_PROVIDER", "smallest")
    monkeypatch.delenv("TTS_FALLBACK_PROVIDER")
    assert isinstance(main.build_tts(), SmallestTTSService)


class FakeKoyal:
    """Answers each finished reply with one chunk of audio and a done event."""

    def __init__(self, mode="ok"):
        self.mode = mode
        self.received: list[dict] = []
        self.headers = None
        self.closed = asyncio.Event()

    def refuse(self, connection, request):
        self.headers = request.headers
        if self.mode == "429":
            return connection.respond(429, "concurrency_limit")

    async def handle(self, ws):
        try:
            async for raw in ws:
                msg = json.loads(raw)
                self.received.append(msg)
                cid = msg.get("context_id")
                if msg["type"] == "cancel":
                    # audio that was already on the wire when the cancel arrived
                    await ws.send(audio_frame(cid, b"\x07\x07" * 800))
                    await ws.send(json.dumps({"type": "done", "context_id": cid,
                                              "reason": "cancelled", "characters": 5}))
                elif msg["type"] == "text" and "voice_id" in msg:
                    if self.mode == "error":
                        await ws.send(json.dumps({"type": "error", "context_id": cid,
                                                  "code": "insufficient_balance",
                                                  "message": TOKEN}))
                    elif self.mode == "drop":
                        await ws.close(1011)
                    elif self.mode == "hold":
                        await ws.send(audio_frame(cid, b"\x01\x01" * 800))
                elif msg.get("finish") and self.mode == "ok":
                    await ws.send(audio_frame(cid, b"\x01\x01" * 800))
                    await ws.send(json.dumps({"type": "done", "context_id": cid,
                                              "reason": "complete", "characters": 5,
                                              "ttfb_ms": 53}))
        finally:
            self.closed.set()


class Collect(FrameProcessor):
    def __init__(self):
        super().__init__()
        self.audio: list[TTSAudioRawFrame] = []
        self.errors: list[str] = []
        self.stopped = 0

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        if isinstance(frame, TTSAudioRawFrame):
            self.audio.append(frame)
        elif isinstance(frame, TTSStoppedFrame):
            self.stopped += 1
            # what the phone transport says once the audio has played
            await self.push_frame(BotStoppedSpeakingFrame(), FrameDirection.UPSTREAM)
        await self.push_frame(frame, direction)


async def until(check, timeout=3.0):
    async with asyncio.timeout(timeout):
        while not check():
            await asyncio.sleep(0.01)


async def run(fake, scenario):
    async with serve(fake.handle, "127.0.0.1", 0, process_request=fake.refuse) as server:
        port = server.sockets[0].getsockname()[1]
        tts = koyal_tts.KoyalTTSService(auth_id="MAXX", auth_token=TOKEN,
                                        base_url=f"ws://127.0.0.1:{port}")
        collect = Collect()
        worker = PipelineWorker(Pipeline([tts, collect]),
                                params=PipelineParams(audio_out_sample_rate=8000))

        @worker.event_handler("on_pipeline_error")
        async def on_error(_worker, frame: ErrorFrame):
            collect.errors.append(frame.error)

        running = asyncio.create_task(WorkerRunner(handle_sigint=False).run(worker))
        try:
            await scenario(worker, collect)
        finally:
            await worker.queue_frames([EndFrame()])
            await asyncio.wait_for(running, 5)


async def test_a_reply_is_sent_and_its_audio_comes_back():
    fake = FakeKoyal()

    async def scenario(worker, collect):
        await worker.queue_frames([TTSSpeakFrame("Hello there.")])
        await until(lambda: collect.stopped == 1)
        await worker.queue_frames([TTSSpeakFrame("Second line.")])
        await until(lambda: collect.stopped == 2)
        assert [f.sample_rate for f in collect.audio] == [8000, 8000]
        assert not collect.errors

    await run(fake, scenario)
    expected = base64.b64encode(f"MAXX:{TOKEN}".encode()).decode()
    assert fake.headers["Authorization"] == f"Basic {expected}"
    firsts = [m for m in fake.received if "voice_id" in m]
    assert firsts[0]["output_format"] == {"container": "raw", "encoding": "pcm_s16le",
                                          "sample_rate": 8000}
    assert firsts[0]["context_id"] != firsts[1]["context_id"]
    assert [m["text"].strip() for m in firsts] == ["Hello there.", "Second line."]
    assert set(fake.received[1]) <= {"type", "context_id", "text", "finish"}
    await asyncio.wait_for(fake.closed.wait(), 2)


async def test_an_interruption_cancels_and_drops_late_audio():
    fake = FakeKoyal("hold")

    async def scenario(worker, collect):
        await worker.queue_frames([TTSSpeakFrame("A long reply.")])
        await until(lambda: collect.audio)
        await worker.queue_frames([InterruptionFrame()])
        await until(lambda: any(m["type"] == "cancel" for m in fake.received))
        await asyncio.sleep(0.2)
        assert len(collect.audio) == 1
        await worker.queue_frames([TTSSpeakFrame("Next one.")])
        await until(lambda: len(collect.audio) == 2)
        assert not collect.errors

    await run(fake, scenario)
    firsts = [m["context_id"] for m in fake.received if "voice_id" in m]
    cancel = next(m for m in fake.received if m["type"] == "cancel")
    assert cancel["context_id"] == firsts[0] != firsts[1]


@pytest.mark.parametrize("mode", ["429", "error", "drop"])
async def test_a_koyal_failure_is_reported_so_the_backup_takes_over(mode):
    logged: list[str] = []
    sink = logger.add(logged.append, level="DEBUG")

    async def scenario(worker, collect):
        await worker.queue_frames([TTSSpeakFrame("Hello.")])
        await until(lambda: collect.errors)
        assert TOKEN not in " ".join(collect.errors)

    try:
        await run(FakeKoyal(mode), scenario)
    finally:
        logger.remove(sink)
    assert TOKEN not in "".join(logged)


async def test_each_reply_logs_its_timing_and_billed_characters():
    logged: list[str] = []
    sink = logger.add(logged.append, level="INFO")

    async def scenario(worker, collect):
        await worker.queue_frames([TTSSpeakFrame("Hello.")])
        await until(lambda: collect.stopped == 1)

    try:
        await run(FakeKoyal(), scenario)
    finally:
        logger.remove(sink)
    line = next(line for line in logged if "Koyal reply" in line)
    assert "ttfb_ms=53" in line and "characters=5" in line and "first_audio_ms=" in line


async def test_a_language_retune_does_not_change_the_configured_language():
    fake = FakeKoyal()

    async def scenario(worker, collect):
        await worker.queue_frames(
            [TTSUpdateSettingsFrame(delta=TTSSettings(language=Language.EN)),
             TTSSpeakFrame("Hello.")])
        await until(lambda: collect.stopped == 1)

    await run(fake, scenario)
    assert fake.received[0]["language"] == "auto"
