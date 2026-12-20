"""The server updates itself from `main`: only a commit whose tests passed, never during a
call, never touching its own env files. The script is run for real; the git remote, CI and docker
are stand-ins."""
import json
import os
import subprocess
from pathlib import Path

import pytest
import server
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / "deploy" / "autodeploy.sh"


def test_busy_says_how_many_calls_are_live():
    with TestClient(server.app) as client:
        assert client.get("/busy").json() == {"calls": 0}


def git(cwd, *args):
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", *args],
                   cwd=cwd, check=True, capture_output=True)


@pytest.fixture
def box(tmp_path):
    origin, app, stubs = tmp_path / "origin", tmp_path / "app", tmp_path / "bin"
    for d in (origin / "backend", origin / "apps/voice", origin / "deploy", app / "deploy", stubs):
        d.mkdir(parents=True)
    (origin / "backend/new.js").write_text("new")
    (origin / "apps/voice/server.py").write_text("")
    (origin / "deploy/Caddyfile").write_text("x")
    (origin / "docker-compose.yml").write_text("services: {}")
    (origin / ".dockerignore").write_text("")
    git(origin, "init", "-b", "main")
    git(origin, "add", "-A")
    git(origin, "commit", "-m", "one")
    (app / "deploy/.env.backend").write_text("SERVER_ONLY")
    (stubs / "docker").write_text('#!/bin/sh\necho "$@" >> "$DOCKER_LOG"\n'
                                  'case "$*" in *"/busy"*) echo "$BUSY";;\n'
                                  '*"exec -T caddy cat"*) echo "$RUNNING";; esac\n')
    (stubs / "curl").write_text('#!/bin/sh\ncat "$CI_FILE"\n')
    for f in stubs.iterdir():
        f.chmod(0o755)

    def run(conclusion="success", calls=0, jobs=("test", "backend", "web"), running="x"):
        ci = tmp_path / "ci.json"
        ci.write_text(json.dumps({"check_runs": [
            {"name": n, "status": "completed", "conclusion": conclusion} for n in jobs]}))
        env = {**os.environ, "PATH": f"{stubs}:{os.environ['PATH']}", "REPO_URL": str(origin),
               "SRC_DIR": str(tmp_path / "src"), "APP_DIR": str(app), "CI_FILE": str(ci),
               "DOCKER_LOG": str(tmp_path / "docker.log"), "BUSY": json.dumps({"calls": calls}),
               "HEALTH_TRIES": "0", "RUNNING": running}
        done = subprocess.run(["bash", str(SCRIPT)], env=env, capture_output=True, text=True)
        log = tmp_path / "docker.log"
        return done, (log.read_text() if log.exists() else ""), app

    return run


def test_a_passed_commit_is_copied_and_started_keeping_the_env_files(box):
    done, docker, app = box()
    assert done.returncode == 0, done.stderr
    assert (app / "backend/new.js").read_text() == "new"
    assert (app / "deploy/.env.backend").read_text() == "SERVER_ONLY"
    assert " up -d\n" in docker


@pytest.mark.parametrize("kw", [{"conclusion": "failure"}, {"jobs": ("test",)}, {"jobs": ()}])
def test_nothing_is_deployed_unless_every_test_job_passed(box, kw):
    done, docker, app = box(**kw)
    assert done.returncode == 0, done.stderr
    assert not (app / "backend/new.js").exists()
    assert docker == ""


def test_a_live_call_is_never_cut_off(box):
    done, docker, _ = box(calls=1)
    assert done.returncode == 0, done.stderr
    assert " up -d" not in docker


def test_the_same_commit_is_not_deployed_twice(box):
    box()
    _, docker, _ = box()
    assert docker.count(" up -d\n") == 1


RECREATE = "up -d --force-recreate caddy"


def test_a_proxy_already_running_the_file_is_left_alone(box):
    _, docker, _ = box()
    assert RECREATE not in docker


def test_a_stale_proxy_is_recreated_although_the_file_was_copied_on_an_earlier_run(box):
    box(calls=1, running="old")  # copies the new file, then waits for the call
    _, docker, _ = box(running="old")
    assert RECREATE in docker


def test_a_stale_proxy_is_recreated_when_there_is_nothing_new_to_deploy(box, tmp_path):
    box()
    (tmp_path / "docker.log").unlink()
    done, docker, _ = box(running="old")
    assert done.returncode == 0, done.stderr
    assert RECREATE in docker


def test_a_stale_proxy_is_not_recreated_during_a_call(box, tmp_path):
    box()
    (tmp_path / "docker.log").unlink()
    _, docker, _ = box(calls=1, running="old")
    assert RECREATE not in docker
