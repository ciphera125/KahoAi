"""The owner's rule of 2026-12-13: nothing is masked until they ask (MASKING=on)."""

import json

import recording_upload
from masking import contains_sensitive, mask_sensitive
from transcript import CallTranscript

AADHAAR = "मेरा आधार 2345 6789 0123 है"


def test_nothing_is_masked_unless_switched_on(monkeypatch):
    monkeypatch.delenv("MASKING", raising=False)
    assert mask_sensitive(AADHAAR) == AADHAAR and not contains_sensitive(AADHAAR)
    monkeypatch.setenv("MASKING", "on")
    assert "2345" not in mask_sensitive(AADHAAR)


def test_the_stored_transcript_and_captions_keep_their_digits(monkeypatch, tmp_path):
    monkeypatch.delenv("MASKING", raising=False)
    t = CallTranscript("c1", tmp_path)
    t.live("caller", "2345 6789")
    t.user("2345 6789 0123")
    t.end()
    lines = [json.loads(x) for f in tmp_path.rglob("*.jsonl") for x in f.read_text().splitlines()]
    texts = [x["text"] for x in lines if "text" in x]
    assert texts == ["2345 6789", "2345 6789 0123"]


async def test_without_cloud_storage_the_studio_still_hears_of_the_recording(monkeypatch, tmp_path):
    for name in ("SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_RECORDINGS_BUCKET"):
        monkeypatch.delenv(name, raising=False)
    wav = tmp_path / "c1.recording.wav"
    wav.write_bytes(b"RIFF1234")
    told = []

    async def report(*args):
        told.append(args)

    assert await recording_upload.upload_recording(wav, "2026/12/c1.wav", report=report) is False
    assert told == [("2026/12/c1.wav", 8, "audio/wav")]
