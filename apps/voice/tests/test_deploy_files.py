"""The deployment files stay safe: no secret baked into an image or a tracked file, nothing private
published, every service has a health check. These read the files; they do not need Docker."""
import re
from pathlib import Path

import pytest
import server
import yaml
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[3]
SECRET_NAME = re.compile(r"(SECRET|TOKEN|PASSWORD|_KEY|SIGNUP_CODE|DATABASE_URL)", re.I)


def read(rel: str) -> str:
    path = ROOT / rel
    assert path.exists(), f"missing {rel}"
    return path.read_text()


@pytest.mark.parametrize("dockerfile", ["backend/Dockerfile", "apps/voice/Dockerfile"])
def test_images_run_unprivileged_and_hold_no_secrets(dockerfile):
    text = read(dockerfile)
    assert re.search(r"^USER\s+(?!root)\S+", text, re.M), "it must not run as root"
    assert "HEALTHCHECK" in text
    assert not re.search(r"COPY[^\n]*\.env\b(?!\.example)", text), "no .env in an image"
    for line in re.findall(r"^(?:ENV|ARG)\s+(\S+)", text, re.M):
        name = line.split("=")[0]
        assert not SECRET_NAME.search(name), (
            f"{name}: a secret is given at run time, never baked in")


def test_dockerignore_keeps_private_data_out_of_every_build():
    ignored = read(".dockerignore").splitlines()
    for must in [".env", ".env.*", "data", "recordings", "leads", "logs",
                 "node_modules", "venv", ".git"]:
        assert any(must in line for line in ignored), f".dockerignore must list {must}"


def test_compose_publishes_only_the_proxy():
    compose = yaml.safe_load(read("docker-compose.yml"))
    for name, svc in compose["services"].items():
        if name == "caddy":
            continue
        assert "ports" not in svc, (
            f"{name} must not publish a port; only the proxy faces the internet")
        assert svc.get("restart"), f"{name} must restart itself"
        assert "healthcheck" in svc or "build" not in svc, f"{name} needs a health check"
    published = [str(p) for p in compose["services"]["caddy"]["ports"]]
    assert all(p.split(":")[-1] in {"80", "443", "443/udp"} for p in published)


def test_the_phone_server_starts_even_when_the_api_is_not_answering_yet():
    """A ringing phone must not wait for the API. studio_link already falls back to data/agents.json
    within STUDIO_TIMEOUT_SECS, so the phone server waits for the API to have *started*,
    never for it to be healthy: on 2026-12-06 a cold `up` with a slow database left the
    phone server not started at all."""
    compose = yaml.safe_load(read("docker-compose.yml"))
    condition = compose["services"]["voice"]["depends_on"]["backend"]["condition"]
    assert condition == "service_started", f"voice waits for {condition}"


def test_render_blueprint_holds_no_secret_values():
    blueprint = yaml.safe_load(read("render.yaml"))
    assert blueprint["services"]
    for svc in blueprint["services"]:
        for var in svc.get("envVars", []):
            if SECRET_NAME.search(var["key"]):
                assert var.get("sync") is False or "generateValue" in var or "fromService" in var, (
                    f"{svc['name']}: {var['key']} belongs in the dashboard, not in git")
        values = {v["key"]: v.get("value") for v in svc.get("envVars", [])}
        if svc["name"] == "kaho-backend":
            assert values.get("NODE_ENV") == "production"


@pytest.mark.parametrize("site", ["frontend", "admin"])
def test_pages_sites_reach_the_api_through_their_own_address(site):
    proxy = read(f"{site}/functions/api/[[path]].js")
    assert "API_ORIGIN" in proxy, "the target comes from a setting, never from the request"
    assert "x-forwarded-host" in proxy.lower() or "headers.delete" in proxy
    assert "_headers" in {p.name for p in (ROOT / site / "public").iterdir()}


def test_env_examples_hold_no_real_looking_secret():
    examples = [".env.example", "backend/.env.example",
                "deploy/env.voice.example", "deploy/env.backend.example"]
    for rel in examples:
        for line in read(rel).splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                value = line.split("=", 1)[1].split("#")[0].strip()
                assert not re.search(r"(sk_|sb_secret|gsk_|eyJ|[0-9a-f]{40,})", value), (
                    f"{rel}: {line[:30]}")


def test_phone_server_answers_a_health_check_without_secrets():
    r = TestClient(server.app).get("/healthz")
    assert r.status_code == 200 and r.json() == {"ok": True}

def test_the_backend_is_given_time_to_run_its_migrations():
    """It applies 30-odd migrations before it answers. Measured on this machine: ~45s from `up` to
    healthy. With a shorter start period compose calls it unhealthy and the phone server,
    which waits for it, never starts at all (seen for real on 2026-12-06)."""
    compose = yaml.safe_load(read("docker-compose.yml"))
    for name in ["backend", "voice"]:
        health = compose["services"][name]["healthcheck"]
        period = health["start_period"]
        assert period.endswith("s") and int(period[:-1]) >= 120, f"{name}: start_period is {period}"
        # Without start_interval the first probe waits a whole `interval`, so a cold
        # `docker compose up` gives up on the backend before it was ever asked (2026-12-06).
        start = health["start_interval"]
        assert start.endswith("s") and int(start[:-1]) <= 10, f"{name}: start_interval is {start}"


def test_the_voice_address_sends_security_headers():
    root = Path(__file__).resolve().parents[3]
    caddy = (root / "deploy" / "Caddyfile").read_text()
    block = caddy[caddy.index("voice.{$DOMAIN}"):]
    for header in ('Strict-Transport-Security "max-age=31536000; includeSubDomains"',
                   'X-Content-Type-Options "nosniff"', 'X-Frame-Options "DENY"',
                   'Referrer-Policy "no-referrer"',
                   "Content-Security-Policy \"default-src 'none'; frame-ancestors 'none'\""):
        assert header in block, header
