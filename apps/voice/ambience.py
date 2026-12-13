"""Quiet room tone under a call.

A call with nothing behind it sounds dead between turns, and a dead line is what a caller hangs up
on. This mixes a faint, generated room tone into everything the caller hears, so the line sounds
open while the agent thinks. The tone is made here, in code, at the transport's own sample rate:
no audio file to ship, and nothing to resample. Off unless `BACKGROUND_SOUND` names a sound.
"""

import math
import os

import numpy as np
from loguru import logger
from pipecat.audio.mixers.base_audio_mixer import BaseAudioMixer
from pipecat.frames.frames import MixerControlFrame, MixerEnableFrame, MixerUpdateSettingsFrame

# Loud enough to hear the line is open, quiet enough to sit under speech on a phone.
DEFAULT_VOLUME = 0.06
# A ceiling the deployment cannot raise: above this the tone starts to mask the agent's words.
MAX_VOLUME = 0.3
LOOP_SECS = 8.0
# How each sound is shaped. `rumble` and `hiss` are how heavily the noise is smoothed (wider is
# deeper), `hiss_level` how much of the bright noise is kept, and `voices` how many streams of
# indistinct chatter sit on top. The chatter is shaped noise, not a recording of anyone: no words
# can be made out in it, which is the point.
# `events` is how many small sounds happen in a loop: a door, a chair, something set down.
SOUNDS = {
    "home": {"rumble": 110, "hiss": 9, "hiss_level": 0.12, "voices": 0, "events": 5},
    "call_center": {"rumble": 90, "hiss": 5, "hiss_level": 0.25, "voices": 4, "events": 0},
}


def _smoothed(noise: np.ndarray, width: int) -> np.ndarray:
    """Noise with the fast wiggles averaged out: the wider the window, the deeper the sound."""
    if width <= 1:
        return noise
    kernel = np.ones(width) / width
    return np.convolve(noise, kernel, mode="same")


def _chatter(rng, samples: int, sample_rate: int, voices: int) -> np.ndarray:
    """Voices heard through a wall: bright noise whose loudness rises and falls at the rate
    syllables do, a few of them at once and none of them in step."""
    together = np.zeros(samples)
    for voice in range(voices):
        # 3 to 6 syllables a second, a different rate for each voice.
        syllables = 3.0 + 3.0 * (voice + 1) / (voices + 1)
        envelope = _smoothed(rng.standard_normal(samples), max(int(sample_rate / syllables), 2))
        envelope = np.clip(envelope / (np.abs(envelope).max() or 1.0), 0.0, None) ** 2
        # One voice nearby and the rest further off: a room, not a wall of sound.
        gain = 1.0 if voice == 0 else 0.35
        together += gain * envelope * _smoothed(rng.standard_normal(samples), 4)
    return together / (1.0 + 0.35 * max(voices - 1, 0))


def _events(rng, tone: np.ndarray, sample_rate: int, count: int) -> np.ndarray:
    """A few small sounds, spread through the loop: something set down, a door, a chair.
    Each is a short burst that dies away, the way a knock in a room does."""
    out = tone.copy()
    length = max(int(0.25 * sample_rate), 2)
    fade = np.exp(-np.linspace(0.0, 7.0, length))
    for _ in range(count):
        at = int(rng.integers(0, max(len(out) - length, 1)))
        out[at:at + length] += 2.5 * fade * _smoothed(rng.standard_normal(length), 3)
    return out


def _make_loop(sound: str, sample_rate: int, volume: float) -> np.ndarray:
    """A seamless loop of room tone, as int16 samples at this transport's rate."""
    shape = SOUNDS[sound]
    samples = max(int(LOOP_SECS * sample_rate), sample_rate)
    # A fixed seed: every call sounds the same, so a complaint about the tone is reproducible.
    rng = np.random.default_rng(7)
    noise = rng.standard_normal(samples + sample_rate)
    tone = (_smoothed(noise, shape["rumble"])
            + shape["hiss_level"] * _smoothed(noise, shape["hiss"]))
    if shape["voices"]:
        tone = 0.2 * tone + _chatter(rng, len(tone), sample_rate, shape["voices"])
    if shape["events"]:
        tone = _events(rng, tone, sample_rate, shape["events"])
    # The loop has to join itself without a click: fade the start in over the tail it follows.
    fade = sample_rate // 4
    ramp = np.linspace(0.0, 1.0, fade)
    tone[:fade] = tone[-fade:] * (1.0 - ramp) + tone[:fade] * ramp
    tone = tone[:-fade]
    peak = float(np.abs(tone).max()) or 1.0
    return (tone / peak * volume * 32767.0).astype(np.int16)


class RoomTone(BaseAudioMixer):
    """Mixes room tone into the audio on its way to the caller."""

    def __init__(self, *, sound: str = "home", volume: float = DEFAULT_VOLUME):
        self.sound = sound if sound in SOUNDS else "home"
        self.volume = volume
        self._loop = np.zeros(0, dtype=np.int16)
        self._at = 0
        self._on = True

    async def start(self, sample_rate: int):
        """Make the loop for this call, at the transport's own sample rate."""
        self._loop = _make_loop(self.sound, sample_rate, self.volume)
        self._at = 0
        logger.info(f"Background sound: {self.sound} at {self.volume:g}")

    async def stop(self):
        """Nothing is held open."""

    async def process_frame(self, frame: MixerControlFrame):
        """Let the call turn the tone off, or change it, while it is running."""
        if isinstance(frame, MixerEnableFrame):
            self._on = frame.enable
        elif isinstance(frame, MixerUpdateSettingsFrame):
            volume = frame.settings.get("volume")
            if isinstance(volume, (int, float)) and not isinstance(volume, bool):
                self.volume = min(MAX_VOLUME, max(0.0, float(volume)))

    async def mix(self, audio: bytes) -> bytes:
        """The caller's audio with the tone under it. Anything unexpected is passed straight
        through: the call must never be degraded by its own background sound."""
        if not self._on or self.volume <= 0 or len(self._loop) == 0:
            return audio
        if len(audio) < 2 or len(audio) % 2:
            return audio
        chunk = np.frombuffer(audio, dtype=np.int16).astype(np.int32)
        where = (np.arange(self._at, self._at + len(chunk)) % len(self._loop))
        self._at = int((self._at + len(chunk)) % len(self._loop))
        mixed = np.clip(chunk + self._loop[where].astype(np.int32), -32768, 32767)
        return mixed.astype(np.int16).tobytes()


def background_sound() -> str | None:
    """BACKGROUND_SOUND, if it names a sound this build has; otherwise none at all."""
    name = (os.getenv("BACKGROUND_SOUND") or "").strip().lower()
    return name if name in SOUNDS else None


def background_volume() -> float:
    """BACKGROUND_SOUND_VOLUME, kept between silence and MAX_VOLUME."""
    raw = (os.getenv("BACKGROUND_SOUND_VOLUME") or "").strip()
    if not raw:
        return DEFAULT_VOLUME
    try:
        volume = float(raw)
    except ValueError:
        return DEFAULT_VOLUME
    if not math.isfinite(volume):
        return DEFAULT_VOLUME
    return min(MAX_VOLUME, max(0.0, volume))


def build_mixer() -> RoomTone | None:
    """The server's own background sound, or None when the deployment asked for none."""
    sound = background_sound()
    return RoomTone(sound=sound, volume=background_volume()) if sound else None


def for_call(agent_config: dict | None) -> RoomTone | None:
    """The sound for this call: the agent's Call settings decide, and only when the agent says
    nothing at all does the server's own BACKGROUND_SOUND apply (a local run has no agent).
    "none" is a clean line, which is what one person phoning another sounds like."""
    chosen = (agent_config or {}).get("background_sound")
    if chosen is None:
        return build_mixer()
    name = str(chosen).strip().lower()
    return RoomTone(sound=name, volume=background_volume()) if name in SOUNDS else None
