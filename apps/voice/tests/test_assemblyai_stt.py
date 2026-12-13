"""STT_PROVIDER=assemblyai: AssemblyAI's realtime agent model, live, for Hindi and English."""

import json
from urllib.parse import parse_qs, urlsplit

import main
import pytest
from pipecat.services.assemblyai.stt import AssemblyAISTTService

MODEL = "assemblyai-stt-3-7-realtime-agent"


@pytest.fixture
def keys(monkeypatch):
    for name in ("ASSEMBLYAI_STT_MODEL", "ASSEMBLYAI_VOICE_FOCUS", "DEEPGRAM_KEYTERMS"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("STT_PROVIDER", "assemblyai")
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "k")


def query(stt):
    return {k: v[0] for k, v in parse_qs(urlsplit(stt._build_ws_url()).query).items()}


def test_the_connection_asks_for_the_model_in_hindi_and_english(keys):
    stt = main.build_stt(keyterms=["EMI", "Aditya"])
    assert isinstance(stt, AssemblyAISTTService)
    q = query(stt)
    assert q["speech_model"] == MODEL
    assert json.loads(q["language_codes"]) == ["hi", "en"]
    assert json.loads(q["keyterms_prompt"]) == ["EMI", "Aditya"]
    assert q["language_detection"] == "true"
    assert "voice_focus" not in q  # it costs extra, so only when asked for


def test_voice_focus_when_asked_for(keys, monkeypatch):
    monkeypatch.setenv("ASSEMBLYAI_VOICE_FOCUS", "near-field")
    assert query(main.build_stt())["voice_focus"] == "near-field"


def test_no_more_than_a_hundred_key_words_are_sent(keys):
    stt = main.build_stt(keyterms=[f"w{i}" for i in range(150)])
    assert len(json.loads(query(stt).get("keyterms_prompt", "[]"))) <= 100


@pytest.mark.parametrize("name,value",
                         [("ASSEMBLYAI_API_KEY", ""), ("ASSEMBLYAI_VOICE_FOCUS", "yes")])
def test_bad_config_stops_startup(keys, monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(SystemExit):
        main.build_stt()
