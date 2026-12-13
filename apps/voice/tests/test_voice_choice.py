"""The agent's published voice is the voice the caller hears."""

import koyal_tts
import main
import pytest
import server


@pytest.fixture
def plivo(monkeypatch):
    monkeypatch.setenv("TTS_PROVIDER", "plivo")
    monkeypatch.setenv("PLIVO_AUTH_ID", "MAID")
    monkeypatch.setenv("PLIVO_AUTH_TOKEN", "t")
    monkeypatch.delenv("TTS_VOICE_ID", raising=False)
    monkeypatch.delenv("TTS_FALLBACK_PROVIDER", raising=False)


def test_there_are_three_voices_two_women_and_a_man():
    assert list(koyal_tts.VOICES) == ["meera", "ritika", "aman"]
    genders = [v.gender for v in koyal_tts.VOICES.values()]
    assert genders == ["female", "female", "male"]
    assert len({v.voice_id for v in koyal_tts.VOICES.values()}) == 3


@pytest.mark.parametrize("name", ["meera", "ritika", "aman"])
def test_each_one_is_the_voice_the_call_speaks_with(plivo, name):
    tts = main.build_tts(voice=name)
    assert tts._voice_id == koyal_tts.VOICES[name].voice_id


def test_the_default_voice_is_used_when_the_agent_names_none(plivo):
    assert main.build_tts()._voice_id == koyal_tts.VOICES[koyal_tts.DEFAULT_VOICE].voice_id


def test_a_voice_this_build_does_not_have_falls_back_instead_of_failing(plivo):
    assert main.build_tts(voice="elvis")._voice_id == koyal_tts.VOICES["meera"].voice_id


def test_the_agents_published_voice_reaches_the_call():
    assert server.from_agent({"voice": "aman"})["voice"] == "aman"
    assert server.from_agent(None)["voice"] is None


def test_the_call_is_built_with_it(plivo, tmp_path, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "k")
    monkeypatch.setenv("GROQ_MODEL_ID", "openai/gpt-oss-20b")
    monkeypatch.setenv("DEEPGRAM_API_KEY", "k")
    monkeypatch.setenv("CALL_LOG_DIR", str(tmp_path / "calls"))
    monkeypatch.setenv("RECORDING_DIR", str(tmp_path / "recordings"))
    monkeypatch.setenv("LATENCY_LOG_PATH", str(tmp_path / "turns.jsonl"))
    from pipecat.processors.frame_processor import FrameProcessor

    class FakeTransport:
        def __init__(self):
            self.out = FrameProcessor(name="out")

        def input(self):
            return FrameProcessor(name="in")

        def output(self):
            return self.out

    worker = main.build_worker(FakeTransport(), voice="ritika")

    def flatten(items):
        for p in items:
            yield from flatten(p.processors) if p.processors else [p]

    spoken = [p for p in flatten(worker._pipeline.processors)
              if isinstance(p, koyal_tts.KoyalTTSService)]
    assert spoken and spoken[0]._voice_id == koyal_tts.VOICES["ritika"].voice_id


# The voice arrives over the network, in the call's config from the Studio. Nothing it
# could say may stop the call from starting.
@pytest.mark.parametrize("hostile", [7, {"a": 1}, ["aman"], None, "", "  AMAN  ", "x" * 10000,
                                     "../../etc/passwd", "meera\x00aman"])
def test_a_voice_name_from_the_network_can_never_break_the_call(plivo, hostile):
    assert main.build_tts(voice=hostile)._voice_id in {v.voice_id
                                                       for v in koyal_tts.VOICES.values()}
