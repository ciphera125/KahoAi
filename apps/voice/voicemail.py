"""An outbound call that reached an answering machine.

Nobody is listening, so the call is ended instead of talked at: the minutes are not spent and no
half-conversation is left on someone's phone. Only outbound calls are watched (an inbound call was
dialled by a person), only while a greeting could still be playing, and only on phrases a machine
says and a person does not. It fails safe in the quiet direction: an unrecognised greeting simply
carries on as a normal call.
"""

import os
import re
import time
from collections.abc import Awaitable, Callable

from loguru import logger
from pipecat.frames.frames import Frame, TranscriptionFrame
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor

# How long after the call connects a machine greeting is still believable.
WINDOW_SECS = 20.0

# Phrases a recording says. Each one is kept narrow on purpose: "not available" alone is
# something a person says ("I am not available tomorrow"), so it only counts with the
# "right now" a recorded greeting uses.
_MACHINE = re.compile(
    r"you(?:'ve| have)?\s+reached"
    r"|leave\s+(?:a|your)\s+(?:message|name)"
    r"|after\s+the\s+(?:tone|beep)"
    r"|record\s+your\s+message"
    r"|not\s+available\s+(?:right\s+now|at\s+the\s+moment|to\s+take)"
    r"|(?:is|are)\s+(?:currently\s+)?unavailable"
    r"|mailbox\s+is\s+full"
    r"|not\s+in\s+service"
    r"|all\s+circuits\s+are\s+busy"
    r"|voice\s?mail"
    r"|जिस\s*नंबर\s*पर"
    r"|अभी\s*उपलब्ध\s*नहीं"
    r"|बीप\s*के\s*बाद"
    r"|संदेश\s*रिकॉर्ड"
    r"|वॉइस\s?मेल",
    re.IGNORECASE,
)


def looks_like_voicemail(text: str) -> bool:
    """Whether these words are a recording rather than a person answering."""
    return bool(text and _MACHINE.search(text))


class VoicemailWatch:
    """Decides, once, whether this call reached a machine."""

    def __init__(self, *, window_secs: float = WINDOW_SECS, now=time.monotonic):
        self._window = window_secs
        self._now = now
        self._started = now()
        self._decided = False

    def heard(self, text: str) -> bool:
        """True exactly once: on the first machine phrase inside the window."""
        if self._decided or self._now() - self._started > self._window:
            return False
        if not looks_like_voicemail(text):
            return False
        self._decided = True
        return True


def enabled() -> bool:
    """VOICEMAIL_DETECTION, on unless the deployment turns it off."""
    return (os.getenv("VOICEMAIL_DETECTION") or "on").strip().lower() not in (
        "off", "false", "0", "no")


def window_secs() -> float:
    """VOICEMAIL_WINDOW_SECS, or the default; anything unusable falls back to it."""
    try:
        value = float(os.getenv("VOICEMAIL_WINDOW_SECS") or WINDOW_SECS)
    except ValueError:
        return WINDOW_SECS
    return value if 1 <= value <= 120 else WINDOW_SECS


class VoicemailProcessor(FrameProcessor):
    """Watches what the other end says and hands a machine greeting to `on_voicemail`.

    Every frame passes through untouched, whatever it decides: this sits on the call path and
    must never be the reason a call stops working.
    """

    def __init__(self, watch: VoicemailWatch):
        super().__init__()
        self._watch = watch
        self.on_voicemail: Callable[[str], Awaitable[None]] | None = None

    async def process_frame(self, frame: Frame, direction: FrameDirection):
        await super().process_frame(frame, direction)
        await self.push_frame(frame, direction)
        if not isinstance(frame, TranscriptionFrame) or self.on_voicemail is None:
            return
        try:
            if self._watch.heard(frame.text or ""):
                logger.warning("The call reached voicemail; ending it")
                await self.on_voicemail(frame.text or "")
        except Exception as e:  # noqa: BLE001 -- the call goes on either way
            logger.warning(f"Voicemail check failed: {type(e).__name__}")


def watch_for(*, outbound: bool, on_machine: str | None = None) -> VoicemailProcessor | None:
    """The watcher for this call, or None when there is nothing to watch for.

    `on_machine` is the agent's own Call setting ("If an answering machine picks up"): only
    "hang_up" is watched. Plivo already decides this when it dials; this is the second look,
    at what the line actually said, for a machine Plivo took for a person.
    """
    if not outbound or on_machine != "hang_up" or not enabled():
        return None
    return VoicemailProcessor(VoicemailWatch(window_secs=window_secs()))
