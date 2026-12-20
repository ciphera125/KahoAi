import os

import pytest

# The server makes its used-webhook store as it is imported: in memory for tests.
os.environ["WEBHOOK_NONCE_FILE"] = ""


@pytest.fixture(autouse=True)
def _local_data_files(tmp_path, monkeypatch):
    """Keep every test away from the real data/ folder.

    The phone server reads saved prompts and numbers on every call; a test that
    drives a call without this once wrote an empty numbers file over the real one
    (2026-10-24). Tests that need a store still set their own paths.
    """
    monkeypatch.setenv("MASKING", "on")  # the masking tests; off is test_masking_off's
    # A developer's .env may point at another speech-to-text, or have the extras switched
    # on; tests mean the defaults.
    monkeypatch.setenv("STT_PROVIDER", "deepgram")
    monkeypatch.delenv("BACKCHANNEL", raising=False)
    monkeypatch.delenv("BACKGROUND_SOUND", raising=False)
    monkeypatch.delenv("PRONUNCIATIONS", raising=False)
    monkeypatch.setenv("NUMBER_STORE_PATH", str(tmp_path / "_numbers.json"))
    monkeypatch.setenv("PROMPT_STORE_PATH", str(tmp_path / "_number_prompts.json"))
    monkeypatch.setenv("CONTACT_STORE_PATH", str(tmp_path / "_contacts.json"))
    monkeypatch.setenv("CALL_LOG_DIR", str(tmp_path / "_calls"))
    monkeypatch.setenv("AGENT_STORE_PATH", str(tmp_path / "_agents.json"))
    monkeypatch.setenv("USER_STORE_PATH", str(tmp_path / "_users.json"))
    monkeypatch.setenv("ACTIVITY_PATH", str(tmp_path / "_activity.jsonl"))
    monkeypatch.setenv("OUTCOME_LOG_PATH", str(tmp_path / "_outcomes.jsonl"))
    monkeypatch.setenv("CALL_INDEX_PATH", str(tmp_path / "_call_index.json"))
    # Most tests post unsigned webhooks; test_server_agents turns the check back on.
    monkeypatch.setenv("PLIVO_VERIFY_SIGNATURE", "false")
    # Never the real Studio: a developer's .env links to it (test_studio_link sets its own).
    monkeypatch.delenv("STUDIO_INTERNAL_URL", raising=False)
    monkeypatch.delenv("STUDIO_INTERNAL_TOKEN", raising=False)
