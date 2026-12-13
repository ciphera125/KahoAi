"""Short acknowledgements while the caller is still talking: "जी", "mm-hmm".

A listener who says nothing at all for twenty seconds sounds like a line that has dropped. A
person drops in a short sound now and then, and that is all this does. It never answers, never
asks, and never counts as the agent's turn.

Off unless `BACKCHANNEL=on`: the agent's own sound can be heard by the speech recognition and
by the interruption rules, and whether that is worth it depends on the line.
"""

import os
import re
import time

from pipecat.frames.frames import (
    Frame,
    InterimTranscriptionFrame,
    UserStartedSpeakingFrame,
    UserStoppedSpeakingFrame,
)
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor

DEFAULT_AFTER_SECS = 2.5
DEFAULT_GAP_SECS = 6.0
# Below this, the caller is answering, not telling a story; a sound over "हाँ" is just rude.
MIN_WORDS = 5
WORDS = {"en": ("mm-hmm", "right", "I see"), "hi": ("जी", "हाँ", "हम्म")}
_DEVANAGARI = re.compile(r"[ऀ-ॿ]")


class Backchannel:
    """Decides whether to make a sound now, and which one."""

    def __init__(self, *, after_secs: float = DEFAULT_AFTER_SECS,
                 gap_secs: float = DEFAULT_GAP_SECS, words: list[str] | None = None,
                 now=time.monotonic):
        self.after_secs = after_secs
        self.gap_secs = gap_secs
        self._words = list(words) if words else None
        self._now = now
        self._turn_started: float | None = None
        self._last_at: float | None = None
        self._said = 0

    def caller_started(self) -> None:
        self._turn_started = self._now()

    def caller_stopped(self) -> None:
        self._turn_started = None

    def heard(self, text: str) -> str | None:
        """The sound to make over this much of the caller's turn, or None to stay quiet."""
        if self._turn_started is None:
            return None
        now = self._now()
        if now - self._turn_started < self.after_secs:
            return None
        if len(text.split()) < MIN_WORDS:
            return None
        if self._last_at is not None and now - self._last_at < self.gap_secs:
            return None
        self._last_at = now
        choices = self._words or WORDS["hi" if _DEVANAGARI.search(text) else "en"]
        word = choices[self._said % len(choices)]
        self._said += 1
        return word


def _seconds(name: str, default: float, low: float, high: float) -> float:
    try:
        value = float(os.getenv(name) or default)
    except ValueError:
        return default
    return value if low <= value <= high else default


def from_env(now=time.monotonic) -> Backchannel | None:
    """The deployment's backchannel, or None when it is off (the default)."""
    if (os.getenv("BACKCHANNEL") or "").strip().lower() not in ("on", "true", "1", "yes"):
        return None
    words = [w.strip() for w in (os.getenv("BACKCHANNEL_WORDS") or "").split(",") if w.strip()]
    return Backchannel(
        after_secs=_seconds("BACKCHANNEL_AFTER_SECS", DEFAULT_AFTER_SECS, 0.5, 30),
        gap_secs=_seconds("BACKCHANNEL_GAP_SECS", DEFAULT_GAP_SECS, 1, 60),
        words=words or None,
        now=now,
    )


class BackchannelProcessor(FrameProcessor):
    """Speaks the sound the Backchannel decides on, and passes every frame through."""

    def __init__(self, brain: Backchannel):
        super().__init__()
        self._brain = brain
        self.say = None  # set once the call can speak

    async def process_frame(self, frame: Frame, direction: FrameDirection):
        await super().process_frame(frame, direction)
        await self.push_frame(frame, direction)
        if isinstance(frame, UserStartedSpeakingFrame):
            self._brain.caller_started()
        elif isinstance(frame, UserStoppedSpeakingFrame):
            self._brain.caller_stopped()
        elif isinstance(frame, InterimTranscriptionFrame) and self.say is not None:
            word = self._brain.heard(frame.text or "")
            if word:
                await self.say(word)
