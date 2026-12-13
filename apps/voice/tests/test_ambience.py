"""Quiet room tone under the call, so a pause does not sound like a dead line."""

import ambience
import numpy as np
import pytest


def pcm(samples: list[int]) -> bytes:
    return np.array(samples, dtype=np.int16).tobytes()


async def started(sound="home", volume=0.06, rate=8000):
    tone = ambience.RoomTone(sound=sound, volume=volume)
    await tone.start(rate)
    return tone


async def test_silence_comes_back_with_something_quiet_in_it():
    tone = await started()
    out = np.frombuffer(await tone.mix(pcm([0] * 800)), dtype=np.int16)
    assert len(out) == 800
    assert 0 < np.abs(out).max() < 4000  # audible, but well under the speech it sits beneath


async def test_the_agents_own_voice_is_never_made_louder_or_wrapped_around():
    tone = await started(volume=0.5)
    loud = [32767, -32768] * 400
    out = np.frombuffer(await tone.mix(pcm(loud)), dtype=np.int16)
    assert out.max() == 32767 and out.min() == -32768  # clipped, never flipped in sign


async def test_turned_down_to_nothing_it_changes_nothing():
    tone = await started(volume=0)
    audio = pcm([100, -100] * 100)
    assert await tone.mix(audio) == audio


async def test_it_keeps_playing_past_the_end_of_its_loop():
    tone = await started()
    heard = [np.frombuffer(await tone.mix(pcm([0] * 1600)), dtype=np.int16)
             for _ in range(60)]  # ~12s at 8k, past any sane loop
    assert all(np.abs(chunk).max() > 0 for chunk in heard)


async def test_an_empty_or_odd_chunk_is_handed_back_untouched():
    tone = await started()
    assert await tone.mix(b"") == b""
    assert await tone.mix(b"\x01") == b"\x01"


@pytest.mark.parametrize("value", ["off", "", "   ", "nonsense", "office"])
def test_no_background_sound_unless_one_this_build_has_is_asked_for(monkeypatch, value):
    monkeypatch.setenv("BACKGROUND_SOUND", value)
    assert ambience.build_mixer() is None


def test_the_deployment_picks_the_sound_and_how_loud_it_is(monkeypatch):
    monkeypatch.setenv("BACKGROUND_SOUND", "home")
    monkeypatch.setenv("BACKGROUND_SOUND_VOLUME", "0.1")
    mixer = ambience.build_mixer()
    assert isinstance(mixer, ambience.RoomTone) and mixer.sound == "home" and mixer.volume == 0.1


@pytest.mark.parametrize("raw,expected", [("2", ambience.MAX_VOLUME), ("-1", 0.0),
                                          ("loud", ambience.DEFAULT_VOLUME)])
def test_the_volume_is_kept_where_it_cannot_drown_the_call(monkeypatch, raw, expected):
    monkeypatch.setenv("BACKGROUND_SOUND", "home")
    monkeypatch.setenv("BACKGROUND_SOUND_VOLUME", raw)
    assert ambience.build_mixer().volume == expected


# The agent's own Call settings choose the sound; the env var is only the fallback for a
# local run, where there is no agent.
def test_the_agent_chooses_the_sound_for_its_own_calls(monkeypatch):
    monkeypatch.delenv("BACKGROUND_SOUND", raising=False)
    assert ambience.for_call({"background_sound": "call_center"}).sound == "call_center"
    assert ambience.for_call({"background_sound": "home"}).sound == "home"


def test_silent_means_silent_whatever_the_server_is_set_to(monkeypatch):
    monkeypatch.setenv("BACKGROUND_SOUND", "home")
    assert ambience.for_call({"background_sound": "none"}) is None


def test_an_agent_that_says_nothing_leaves_it_to_the_server(monkeypatch):
    monkeypatch.setenv("BACKGROUND_SOUND", "home")
    assert ambience.for_call(None).sound == "home"
    assert ambience.for_call({}).sound == "home"


def test_a_sound_this_build_does_not_have_is_no_sound(monkeypatch):
    monkeypatch.delenv("BACKGROUND_SOUND", raising=False)
    assert ambience.for_call({"background_sound": "jungle"}) is None


def busy(tone) -> float:
    """How much of the time something is going on: near 1 for a room full of voices, low for a
    quiet room where the sound is a few separate events with stillness between them."""
    block = np.abs(tone._loop.astype(np.float64))[: 8000 * 4].reshape(-1, 400).mean(axis=1)
    return float((block > block.max() / 4).mean())


async def test_the_three_choices_sound_like_three_different_things():
    home = await started("home")
    centre = await started("call_center")
    assert not np.array_equal(home._loop, centre._loop)
    # Voices carry on the whole time; a quiet room is still between one sound and the next.
    assert busy(centre) > 0.6
    assert busy(home) < 0.3
    assert ambience.for_call({"background_sound": "none"}) is None  # and silence is silence


async def test_the_quiet_room_has_the_odd_small_sound_in_it():
    home = await started("home")
    loud = np.abs(home._loop.astype(np.float64))
    assert loud.max() > 4 * loud.mean()  # something happens, it is not a flat hum
