"""server.NonceStore: a signed webhook's nonce is good once, for a bounded time and space."""

from pathlib import Path

import server


def store(**kw):
    clock = {"t": 1000.0}
    s = server.NonceStore(clock=lambda: clock["t"], **kw)
    return s, clock


def test_first_use_passes_second_is_a_replay():
    s, _ = store(ttl=600, cap=100)
    assert s.claim("n1") is True
    assert s.claim("n1") is False


def test_a_nonce_is_forgotten_after_the_ttl():
    s, clock = store(ttl=600, cap=100)
    assert s.claim("n1")
    clock["t"] += 601
    assert s.claim("n1") is True  # Plivo's own window is long past; memory is not kept forever


def test_the_store_never_exceeds_its_cap_and_evicts_the_oldest():
    s, clock = store(ttl=600, cap=3)
    for i in range(5):
        clock["t"] += 1
        assert s.claim(f"n{i}")
    assert len(s) == 3
    assert s.claim("n4") is False  # newest still remembered
    assert s.claim("n0") is True   # oldest was evicted


def test_a_used_nonce_is_still_refused_after_a_restart(tmp_path):
    path = tmp_path / "nonces"
    first, _ = store(ttl=600, cap=100, path=path)
    assert first.claim("n1")
    again, _ = store(ttl=600, cap=100, path=path)
    assert again.claim("n1") is False
    assert again.claim("n2") is True


def test_an_unusable_file_never_stops_a_call(tmp_path):
    s, _ = store(ttl=600, cap=100, path=tmp_path)  # a directory: cannot be read or written
    assert s.claim("n1") is True
    assert s.claim("n1") is False


def test_the_server_remembers_nonces_for_a_day():
    assert server.NONCE_TTL_SECS == 24 * 3600


def test_used_nonces_are_kept_on_the_logs_volume():
    # docker-compose keeps <root>/logs across deploys; apps/voice/logs is lost with the container.
    root = Path(server.__file__).resolve().parents[2]
    assert server._NONCE_FILE == root / "logs" / "webhook_nonces.jsonl"
