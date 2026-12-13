"""The human-like extras reach the real pipeline, and only when they are asked for."""

import backchannel
import pytest
import voicemail
from main import build_worker
from pipecat.processors.frame_processor import FrameProcessor


class FakeTransport:
    def __init__(self):
        self.out = FrameProcessor(name="transport-output")

    def input(self):
        return FrameProcessor(name="transport-input")

    def output(self):
        return self.out


@pytest.fixture
def worker_env(monkeypatch, tmp_path):
    for name in ("DEEPGRAM_API_KEY", "GROQ_API_KEY"):
        monkeypatch.setenv(name, "k")
    monkeypatch.setenv("GROQ_MODEL_ID", "openai/gpt-oss-20b")
    monkeypatch.setenv("TTS_PROVIDER", "deepgram")
    monkeypatch.setenv("DEEPGRAM_VOICE_ID", "aura-2-thalia-en")
    monkeypatch.setenv("DEEPGRAM_MODEL", "nova-3")
    monkeypatch.setenv("DEEPGRAM_LANGUAGE", "multi")
    monkeypatch.delenv("TTS_FALLBACK_PROVIDER", raising=False)
    monkeypatch.delenv("BACKCHANNEL", raising=False)
    monkeypatch.delenv("VOICEMAIL_DETECTION", raising=False)
    monkeypatch.setenv("CALL_LOG_DIR", str(tmp_path / "calls"))
    monkeypatch.setenv("RECORDING_DIR", str(tmp_path / "recordings"))
    monkeypatch.setenv("LATENCY_LOG_PATH", str(tmp_path / "turns.jsonl"))


def processors(worker) -> list:
    def flatten(items):
        for p in items:
            yield from flatten(p.processors) if p.processors else [p]

    return list(flatten(worker._pipeline.processors))


def kinds(worker) -> list:
    return [type(p) for p in processors(worker)]


def test_an_outbound_call_is_watched_for_an_answering_machine(worker_env):
    worker = build_worker(FakeTransport(), outbound=True, on_machine="hang_up")
    assert voicemail.VoicemailProcessor in kinds(worker)


def test_an_inbound_call_is_not(worker_env):
    worker = build_worker(FakeTransport(), on_machine="hang_up")
    assert voicemail.VoicemailProcessor not in kinds(worker)


def test_nor_is_an_agent_that_was_told_to_carry_on_talking(worker_env):
    worker = build_worker(FakeTransport(), outbound=True, on_machine="talk")
    assert voicemail.VoicemailProcessor not in kinds(worker)


def test_the_watcher_can_end_the_call_it_is_on(worker_env):
    worker = build_worker(FakeTransport(), outbound=True, on_machine="hang_up")
    watch = next(p for p in processors(worker) if isinstance(p, voicemail.VoicemailProcessor))
    assert watch.on_voicemail is not None


def test_short_sounds_are_only_in_the_pipeline_when_turned_on(worker_env, monkeypatch):
    assert backchannel.BackchannelProcessor not in kinds(build_worker(FakeTransport()))
    monkeypatch.setenv("BACKCHANNEL", "on")
    worker = build_worker(FakeTransport())
    sounds = next(p for p in processors(worker)
                  if isinstance(p, backchannel.BackchannelProcessor))
    assert sounds.say is not None


def test_they_listen_before_the_model_is_asked_for_a_reply(worker_env, monkeypatch):
    monkeypatch.setenv("BACKCHANNEL", "on")
    order = kinds(build_worker(FakeTransport(), outbound=True, on_machine="hang_up"))
    assert (order.index(voicemail.VoicemailProcessor)
            < order.index(backchannel.BackchannelProcessor))
