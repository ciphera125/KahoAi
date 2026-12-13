"""STT_PROVIDER=groq: Whisper large v3 on Groq, for local testing. Deepgram stays the default."""

import main
import pytest
from pipecat.services.groq.stt import GroqSTTService


@pytest.fixture
def keys(monkeypatch):
    for name in ("STT_PROVIDER", "GROQ_STT_MODEL", "GROQ_STT_LANGUAGE"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("GROQ_API_KEY", "k")
    monkeypatch.setenv("DEEPGRAM_API_KEY", "k")
    monkeypatch.setenv("DEEPGRAM_MODEL", "nova-3")
    monkeypatch.setenv("DEEPGRAM_LANGUAGE", "multi")


def test_deepgram_stays_the_default(keys):
    assert isinstance(main.build_stt(), main.DeepgramSTTService)


def test_groq_is_whisper_large_v3_in_hindi(keys, monkeypatch):
    monkeypatch.setenv("STT_PROVIDER", "groq")
    stt = main.build_stt(keyterms=["EMI"])
    assert isinstance(stt, GroqSTTService)
    assert (stt._settings.model, stt._settings.language) == ("whisper-large-v3", "hi")


@pytest.mark.parametrize("name,value", [("STT_PROVIDER", "wispr"), ("GROQ_API_KEY", "")])
def test_bad_config_stops_startup(keys, monkeypatch, name, value):
    monkeypatch.setenv("STT_PROVIDER", "groq")
    monkeypatch.setenv(name, value)
    with pytest.raises(SystemExit):
        main.build_stt()
