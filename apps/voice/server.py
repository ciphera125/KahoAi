"""Phone entrypoint: Plivo calls in, the same pipeline as main.py answers.

    python apps/voice/server.py        # listens on PORT (default 8000)

Point a Plivo number's Answer URL at https://<PUBLIC_HOST>/answer. Plivo fetches
it when a call arrives, and the reply tells Plivo to open a bidirectional audio
stream to wss://<PUBLIC_HOST>/ws. That websocket carries 8kHz mu-law both ways;
PlivoFrameSerializer converts it to and from the PCM the pipeline works in, and
tells Plivo to drop queued audio when the caller barges in.

The server is on the public internet, and an open /ws would let anyone run up
our STT, LLM and TTS bills, so: /answer, /hangup and /transfer need WEBHOOK_SECRET
as ?token= *and* Plivo's V3 signature (the secret alone rides in URLs and logs);
/ws needs a single-use token that /answer issues for that one call, valid for
STREAM_TOKEN_SECS, with the call's settings kept here rather than in its URL.
"""

import asyncio
import base64
import copy
import hmac
import json
import logging
import math
import os
import re
import secrets
import sys
import time
from contextlib import asynccontextmanager
from html import escape
from pathlib import Path
from urllib.parse import parse_qs, quote

import agents_store
import aiohttp
import ambience
import call_outcomes
import language
import notice_audio
import numbers_store
import personas
import plivo_signature
import prompt_store
import recording_upload
import studio_link
import uvicorn
import uvicorn.config
from dotenv import load_dotenv
from duration_limit import (
    DEFAULT_MAX_SECS,
    configured_ceiling,
    end_after_goodbye,
    enforce_max_duration,
    goodbye_grace,
    resolve_max_duration,
)
from fastapi import FastAPI, Query, Request, Response, WebSocket
from groq_usage import log_groq_call
from loguru import logger
from main import (
    build_tts,
    build_worker,
    ensure_ca_bundle,
    env,
    recording_notice_text,
    recordings_dir,
    require_env,
)
from pipecat.pipeline.worker import PipelineParams
from pipecat.serializers.plivo import PlivoFrameSerializer
from pipecat.transports.websocket.fastapi import FastAPIWebsocketParams, FastAPIWebsocketTransport
from pipecat.workers.runner import WorkerRunner
from rate_limit import ConnectionLimiter, ws_max_concurrent_calls, ws_rate_limit_per_minute
from recording import delete_expired_recordings, recording_retention_days
from resilience import DEFAULT_APOLOGY, safe_reason

# Pipecat's own hang-up request has no timeout, and a hang-up that stalls is a call
# that keeps running, so it gets one here.
HANGUP_TIMEOUT_SECS = 10.0
TRANSFER_TIMEOUT_SECS = 10.0
# Five cutoff steps, each bounded by duration_limit.STEP_TIMEOUT_SECS, plus slack.
CUTOFF_FINISH_SECS = 55.0
# Past the longest call, how long its /ws slot may still be held (cutoff, summary, teardown).
SLOT_MARGIN_SECS = 300.0

# Plivo carries the call as 8kHz mu-law in both directions.
PHONE_LINE_RATE = 8000

# Silero VAD only accepts 8kHz or 16kHz. The phone line is 8kHz, and the
# serializer upsamples it to this before it reaches VAD and STT.
PIPELINE_INPUT_RATE = 16000

# A running server deletes recordings past RECORDING_RETENTION_DAYS at start and
# then this often, so nothing outlives the window by more than an hour.
RETENTION_SWEEP_SECS = 3600.0

# Built lazily (not at import) so WS_RATE_LIMIT_PER_MINUTE/WS_MAX_CONCURRENT_CALLS
# are read after .env is loaded, and so a test can reset it to a fresh instance
# with its own thresholds and a fake clock. One instance for the process: the
# whole point is a shared count across every connection, not a per-request one.
_ws_limiter: ConnectionLimiter | None = None


def ws_limiter() -> ConnectionLimiter:
    global _ws_limiter
    if _ws_limiter is None:
        try:
            longest = configured_ceiling()
        except ValueError:  # each call is refused for this; the limiter still has to work
            longest = DEFAULT_MAX_SECS
        _ws_limiter = ConnectionLimiter(ws_rate_limit_per_minute(), ws_max_concurrent_calls(),
                                        hold_secs=longest + SLOT_MARGIN_SECS)
    return _ws_limiter


def client_ip(websocket: WebSocket) -> str:
    """The connecting address, or a fixed placeholder if the transport has none
    (seen in tests). Never raises: a missing address must not break the limiter."""
    return websocket.client.host if websocket.client else "unknown"


async def enforce_recording_retention(days: float) -> None:
    while True:
        try:
            await asyncio.to_thread(delete_expired_recordings, recordings_dir(), days)
        except Exception as e:  # noqa: BLE001 - one bad pass must not end the sweeping
            logger.error(f"Recording retention sweep failed: {safe_reason(e)}")
        await asyncio.sleep(RETENTION_SWEEP_SECS)


@asynccontextmanager
async def lifespan(app: FastAPI):
    days = recording_retention_days()
    logger.info(f"Recordings are deleted {days:g} days after the call (checked hourly)")
    sweeper = asyncio.create_task(enforce_recording_retention(days))
    try:
        yield
    finally:
        sweeper.cancel()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


class FailOpenPlivoSerializer(PlivoFrameSerializer):
    """Plivo serializer that can be told not to hang up when the stream ends.

    Normally the call is hung up when the pipeline ends. When our own text to
    speech is what broke, the caller has heard nothing, so hanging up would
    just drop the line. With `fail_open` set the stream is closed and the call
    is left alone: Plivo carries on to the <Speak> after the <Stream> in the
    answer XML and reads the caller an apology with its own voice.
    """

    fail_open = False

    def __init__(self, *, stream_id, call_id=None, auth_id=None, auth_token=None, params=None):
        super().__init__(
            stream_id=stream_id,
            call_id=call_id,
            auth_id=auth_id,
            auth_token=auth_token,
            params=params,
        )
        self._forced_hangup = (auth_id, auth_token, call_id)

    async def _bounded_hang_up(self) -> None:
        try:
            await asyncio.wait_for(super()._hang_up_call(), HANGUP_TIMEOUT_SECS)
        except TimeoutError:
            logger.error(f"Plivo hang-up did not answer within {HANGUP_TIMEOUT_SECS:g}s")

    async def _hang_up_call(self):
        if self.fail_open:
            logger.warning("Leaving the call open for Plivo's own apology")
            return
        await self._bounded_hang_up()

    async def hang_up(self) -> None:
        """Hang up now, whatever `fail_open` says. Used by the maximum-duration guard.

        Pipecat's own hang-up logs its failures and returns as if it had worked,
        which would let the guard report success for a call it never ended. This
        one raises, so the guard can say plainly that the hang-up failed. A 404
        means the call had already ended, which is what was wanted.
        """
        auth_id, auth_token, call_id = self._forced_hangup
        if not (auth_id and auth_token and call_id):
            raise RuntimeError("no Plivo credentials or call id to hang up with")
        url = f"https://api.plivo.com/v1/Account/{auth_id}/Call/{call_id}/"

        # Built by hand: aiohttp's helpers for this have changed across versions.
        basic = base64.b64encode(f"{auth_id}:{auth_token}".encode()).decode()

        async def delete() -> None:
            async with aiohttp.ClientSession() as session:
                async with session.delete(url, headers={"Authorization": f"Basic {basic}"}) as r:
                    if r.status not in (204, 404):
                        raise RuntimeError(f"Plivo answered HTTP {r.status} to the hang-up")

        try:
            await asyncio.wait_for(delete(), HANGUP_TIMEOUT_SECS)
        except TimeoutError:
            raise RuntimeError(
                f"Plivo did not answer the hang-up within {HANGUP_TIMEOUT_SECS:g}s"
            ) from None


def authorized(token: str | None) -> bool:
    secret = env("WEBHOOK_SECRET")
    return bool(secret and token) and hmac.compare_digest(token, secret)


def clean_caller(raw: str | None) -> str | None:
    """A phone number as digits with an optional +, or None. It arrives from the network."""
    digits = re.sub(r"[^\d+]", "", raw or "")[:20]
    return digits or None


STREAM_TOKEN_SECS = 120.0  # Plivo opens the stream within a second of the answer
_streams: dict[str, tuple[float, dict]] = {}


def issue_stream(call: dict) -> str:
    """A single-use token for one call's stream. What the answer decided (caller,
    agent, duration) stays here, keyed by it, so the stream URL carries nothing
    to tamper with and no shared secret."""
    now = time.monotonic()
    for token in [t for t, (expires, _) in _streams.items() if expires < now]:
        del _streams[token]
    token = secrets.token_urlsafe(24)
    _streams[token] = (now + STREAM_TOKEN_SECS, dict(call))
    return token


def claim_stream(token: str | None) -> dict | None:
    """The call a stream token was issued for, once; None if unknown, used or expired."""
    if not token or len(token) > 64:
        return None
    entry = _streams.pop(token, None)
    if entry is None or entry[0] < time.monotonic():
        return None
    return entry[1]


def answer_xml(host: str, stream_token: str, apology: str = DEFAULT_APOLOGY) -> str:
    """The Plivo XML that connects a live call to our websocket."""
    url = escape(f"wss://{host}/ws?stream={stream_token}")
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        '<Stream bidirectional="true" keepCallAlive="true" '
        f'contentType="audio/x-mulaw;rate={PHONE_LINE_RATE}">{url}</Stream>'
        # Reached only if the stream ends without the call being hung up, which is
        # what a provider failure that stops us speaking does on purpose.
        f'<Speak language="en-IN">{escape(apology)}</Speak>'
        "</Response>"
    )


# What a caller hears when the organization they rang cannot take calls right now. Said by Plivo
# itself, with no agent and no model, and never a word about plans or minutes: that is between
# Kaho and its customer.
UNAVAILABLE_MESSAGE = "Sorry, we cannot take your call right now. Please try again later."


def unavailable_xml(message: str = UNAVAILABLE_MESSAGE) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        f'<Response><Speak language="en-IN">{escape(message)}</Speak><Hangup/></Response>'
    )


def transfer_number() -> str | None:
    """The human line the agent may hand calls to, from TRANSFER_NUMBER only."""
    number = clean_caller(env("TRANSFER_NUMBER"))
    return number if number and len(re.sub(r"\D", "", number)) >= 7 else None


def transfer_xml(number: str, message: str = "Connecting you now.") -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        f'<Response><Speak language="en-IN">{escape(message)}</Speak>'
        f"<Dial><Number>{escape(number)}</Number></Dial></Response>"
    )


@app.get("/healthz")
async def healthz():
    """For the host's health check: answers without a secret and says nothing about the
    server's settings, so it is safe to leave open."""
    return {"ok": True}


@app.get("/busy")
async def busy():
    """How many calls are live, so a redeploy can wait. The proxy does not publish this path."""
    return {"calls": ws_limiter().live}


@app.api_route("/transfer", methods=["GET", "POST"])
async def transfer(request: Request, token: str | None = Query(None)):
    """Plivo fetches this after a transfer request and dials the human."""
    number = transfer_number()
    if not authorized(token) or not number:
        return Response(status_code=403)
    body = await read_capped(request)
    if body is None:
        return Response(status_code=413)
    form = parse_qs(body.decode("utf-8", "replace"), keep_blank_values=True)
    if verify_signatures() and not signed_by_plivo(request, form):
        logger.warning("Refusing a /transfer request without a valid Plivo signature")
        return Response(status_code=403)
    return Response(transfer_xml(number), media_type="text/xml")


async def request_transfer(
    auth_id: str, auth_token: str, call_id: str, url: str, api_base: str = "https://api.plivo.com"
) -> None:
    """Ask Plivo to move the live call onto `url`. Raises unless Plivo accepts it."""
    api = f"{api_base}/v1/Account/{auth_id}/Call/{call_id}/"
    timeout = aiohttp.ClientTimeout(total=TRANSFER_TIMEOUT_SECS)
    async with aiohttp.ClientSession(timeout=timeout) as session:
        async with session.post(
            api,
            json={"legs": "aleg", "aleg_url": url, "aleg_method": "POST"},
            headers={"Authorization": aiohttp.encode_basic_auth(auth_id, auth_token)},
        ) as r:
            if r.status not in (200, 201, 202):
                raise RuntimeError(f"Plivo refused the transfer (HTTP {r.status})")


@app.api_route("/answer", methods=["GET", "POST"])
async def answer(request: Request, token: str | None = Query(None)):
    if not authorized(token):
        return Response(status_code=403)
    # Plivo posts its parameters as a form body; a GET carries them in the query.
    body = await read_capped(request)
    if body is None:
        logger.warning("Refusing an oversized /answer body")
        return Response(status_code=413)
    form = parse_qs(body.decode("utf-8", "replace"), keep_blank_values=True)
    if verify_signatures() and not signed_by_plivo(request, form):
        # WEBHOOK_SECRET alone is not enough: it rides in URLs and logs.
        logger.warning("Refusing an /answer request without a valid Plivo signature")
        return Response(status_code=403)
    params = {**form, **parse_qs(request.url.query)}
    first = lambda key: (params.get(key) or [None])[0]  # noqa: E731

    # An outbound call is dialled by scripts/call.py, which names the agent, the
    # party being called (`peer`) and a maximum duration in the answer URL.
    agent = first("agent")
    if agent:
        try:
            personas.resolve(agent)
        except ValueError as e:
            logger.error(f"Refusing the call: {e}")
            return Response(str(e), status_code=400)
    try:
        requested = float(first("max")) if first("max") else None
        max_secs = resolve_max_duration(requested)
    except ValueError as e:
        logger.error(f"Refusing the call: {e}")
        return Response(str(e), status_code=400)

    peer = clean_caller(first("peer"))
    # Who is on the other end, so the Studio can fill a prompt's {{customer_name}} and
    # the rest in before the model ever sees it.
    caller = peer or clean_caller(first("From"))
    # A Studio agent: named by an outbound call from the Studio, or the one our
    # number routes to for an inbound call. Checked here, so a bad id never rings.
    studio_agent = first("studio_agent")
    if studio_agent:
        config = await agent_config_for(agent_id=studio_agent, caller=caller)
        if config is None:
            logger.error("Refusing the call: unknown Studio agent")
            return Response("unknown agent", status_code=400)
    elif not peer:
        config = await agent_config_for(number=first("To"), caller=caller)
    else:
        config = None
    # An inbound call for an organization whose plan is not open, or that has no minutes left, is
    # not answered by the agent. A call already dialled out (`peer`) was allowed when it was
    # placed, so the person who picked up is not cut off.
    if config and config.get("blocked") and not peer:
        logger.warning(f"Not answering an inbound call: {config['blocked']}")
        return Response(unavailable_xml(), media_type="text/xml")
    if config:
        max_secs = min(max_secs, config["max_secs"])
    logger.info(f"{'Outbound call to' if peer else 'Inbound call from'} {caller or 'unknown'}")
    apology = env("FAILURE_MESSAGE") or DEFAULT_APOLOGY
    stream_token = issue_stream({"caller": caller, "agent": agent, "max_secs": max_secs,
                                 "outbound": bool(peer),
                                 "studio_agent": config["agent_id"] if config else None,
                                 "agent_config": config,
                                 "language": call_language(first("language"), config)})
    return Response(answer_xml(env("PUBLIC_HOST"), stream_token, apology),
                    media_type="text/xml")


def call_language(requested: str | None, config: dict | None) -> str:
    """The language mode for this call: the one the call was placed with, else its agent's,
    else follow the caller. A value that is not one of the four modes is ignored rather
    than obeyed or refused: it ends up inside the prompt, and a call must still ring."""
    if isinstance(requested, str) and requested.strip().lower() in language.MODES:
        return requested.strip().lower()
    return language.clean_mode((config or {}).get("language"))


MAX_WEBHOOK_BODY = 16 * 1024  # Plivo's form posts are well under 2KB


async def read_capped(request: Request, limit: int = MAX_WEBHOOK_BODY) -> bytes | None:
    """The request body, or None if it is over `limit`. Stops reading at the limit,
    so a huge body (with or without a Content-Length) is never held in memory."""
    try:
        if int(request.headers.get("content-length") or 0) > limit:
            return None
    except ValueError:
        return None
    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > limit:
            return None
    return bytes(body)


def verify_signatures() -> bool:
    """Plivo's signature is checked unless PLIVO_VERIFY_SIGNATURE=false (tests)."""
    return (env("PLIVO_VERIFY_SIGNATURE") or "true").strip().lower() != "false"


NONCE_TTL_SECS = 24 * 3600


class NonceStore:
    """Nonces of webhooks already accepted. Plivo's signature binds the request to
    one nonce, but nothing else stops a captured request being sent again, so each
    nonce is good once. Bounded in time (ttl) and space (cap, oldest dropped), so
    a flood of requests cannot grow it without limit. With a `path`, they are
    also kept in that file, so a restart does not forget them. A file that cannot
    be used is logged and ignored: it must never stop a call."""

    def __init__(self, ttl: float = 600.0, cap: int = 20_000, clock=time.time, path=None) -> None:
        self._ttl, self._cap, self._clock = ttl, cap, clock
        self._seen: dict[str, float] = {}  # insertion order is age order
        self._path = Path(path) if path else None
        self._lines = 0
        self._load()

    def __len__(self) -> int:
        return len(self._seen)

    def _load(self) -> None:
        if not (self._path and self._path.is_file()):
            return
        try:
            for line in self._path.read_text(encoding="utf-8").splitlines():
                self._lines += 1
                try:
                    at, nonce = json.loads(line)
                except (ValueError, TypeError):
                    continue  # a line cut short by a crash
                self._seen[nonce] = float(at)
        except OSError as e:
            logger.warning(f"Could not read the used-webhook file: {type(e).__name__}")

    def _save(self, nonce: str, now: float) -> None:
        if not self._path:
            return
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            if self._lines > 2 * self._cap:  # rewrite with only what is still remembered
                kept = "".join(json.dumps([at, n]) + "\n" for n, at in self._seen.items())
                self._path.write_text(kept, encoding="utf-8")
                self._lines = len(self._seen)
                return
            with self._path.open("a", encoding="utf-8") as f:
                f.write(json.dumps([now, nonce]) + "\n")
            self._lines += 1
        except OSError as e:
            logger.warning(f"Could not write the used-webhook file: {type(e).__name__}")

    def claim(self, nonce: str) -> bool:
        """True the first time a nonce is seen, False on a replay."""
        now = self._clock()
        while self._seen:
            oldest, first = next(iter(self._seen.items()))
            if now - first <= self._ttl:
                break
            del self._seen[oldest]
        if nonce in self._seen:
            return False
        self._seen[nonce] = now
        while len(self._seen) > self._cap:
            del self._seen[next(iter(self._seen))]
        self._save(nonce, now)
        return True


# WEBHOOK_NONCE_FILE="" keeps them in memory only (tests).
# The repository's logs/ folder, which the container keeps on a volume.
_NONCE_FILE = Path(__file__).resolve().parents[2] / "logs" / "webhook_nonces.jsonl"
_nonces = NonceStore(ttl=NONCE_TTL_SECS,
                     path=os.environ.get("WEBHOOK_NONCE_FILE", str(_NONCE_FILE)))


def signed_by_plivo(request: Request, body: dict) -> bool:
    """Whether Plivo signed this webhook. The URL is rebuilt with PUBLIC_HOST, as
    Plivo called it through the tunnel, not as it arrives here."""
    url = f"https://{env('PUBLIC_HOST')}{request.url.path}"
    if request.url.query:
        url += f"?{request.url.query}"
    nonce = request.headers.get("x-plivo-signature-v3-nonce")
    if not plivo_signature.valid(
            request.method, url, body, nonce,
            request.headers.get("x-plivo-signature-v3"), plivo_auth()[1]):
        return False
    # Only a verified request uses up its nonce, so garbage cannot burn real ones.
    return _nonces.claim(nonce)


@app.api_route("/hangup", methods=["GET", "POST"])
async def hangup(request: Request, token: str | None = Query(None)):
    """Plivo's report of how an outbound call ended (picked up, busy, no answer).

    It arrives from the internet, so only the fields we use are kept, each one
    checked; anything else in it is dropped. Junk is answered 200 and ignored, so
    Plivo does not retry it."""
    if not authorized(token):
        return Response(status_code=403)
    body = await read_capped(request)
    if body is None:
        return Response(status_code=413)
    form = parse_qs(body.decode("utf-8", "replace"), keep_blank_values=True)
    if verify_signatures() and not signed_by_plivo(request, form):
        # The shared secret alone is not enough: it rides in URLs and logs.
        logger.warning("Refusing a /hangup report without a valid Plivo signature")
        return Response(status_code=403)
    params = {**form, **parse_qs(request.url.query)}
    first = lambda key: (params.get(key) or [None])[0]  # noqa: E731
    call_id = first("CallUUID") or first("RequestUUID")
    outcome = dict(
        status=call_outcomes.classify(first("CallStatus"), first("HangupCauseName"),
                                      first("BillDuration")),
        cause=first("HangupCauseName"), duration_secs=first("BillDuration"),
        request_uuid=first("RequestUUID"), peer=clean_caller(first("peer")),
        direction=first("Direction"), agent_id=first("studio_agent"))
    try:
        call_outcomes.default_log().record(call_id or "", **outcome)
    except ValueError:
        logger.warning("Ignoring a hangup report with no usable call id")
        return Response(status_code=200)
    if outcome["duration_secs"] is not None:
        try:
            outcome["duration_secs"] = int(float(outcome["duration_secs"]))
        except ValueError:
            outcome["duration_secs"] = None
    # Bounded and never raises: the local log above is the record either way.
    await studio_link.report_outcome(call_id, outcome)
    return Response(status_code=200)


async def read_start(websocket: WebSocket) -> dict:
    """Plivo opens the stream with a start event naming the stream and call."""
    while True:
        message = json.loads(await websocket.receive_text())
        if message.get("event") == "start":
            logger.debug(f"Plivo start event: {message}")
            return message.get("start") or message


@app.websocket("/ws")
async def stream(websocket: WebSocket, stream: str | None = Query(None)):
    # Only a token /answer issued, once, within STREAM_TOKEN_SECS. The call's
    # settings come from what /answer decided, never from this URL.
    call = claim_stream(stream)
    if call is None:
        await websocket.close(code=1008)
        return
    caller, agent = call["caller"], call["agent"]
    max_secs, studio_agent = call["max_secs"], call["studio_agent"]
    ip = client_ip(websocket)
    slot = object()
    if reason := ws_limiter().try_accept(ip, slot):
        # loguru's own line already carries a timestamp; name the IP and the
        # limit explicitly so a real spike and a probing attacker both show up
        # on a plain grep of this log, not just as an unexplained close code.
        logger.warning(f"Rejecting /ws from {ip}: {reason}")
        await websocket.close(code=1013)
        return
    # Everything from here on is inside the try: however this ends, the slot is given back.
    try:
        # The query string is not trusted just because the token matched: an unknown
        # agent must reject this one call, never take the server down (load_system_prompt
        # exits the process on a missing file).
        persona_path = None
        if agent:
            try:
                persona_path = personas.resolve(agent)
            except ValueError as e:
                logger.error(f"Rejecting the stream: {e}")
                await websocket.close(code=1008)
                return
        try:
            limit = resolve_max_duration(max_secs if max_secs and math.isfinite(max_secs) else None)
        except ValueError as e:
            logger.error(f"Rejecting the stream: {e}")
            await websocket.close(code=1011)
            return
        if studio_link.configured():
            # What /answer read from the Studio seconds ago: asking again would put a
            # network round trip between pickup and the greeting.
            agent_config = call.get("agent_config")
        else:
            # Read again, not trusted from the URL: an agent deleted while the phone rang
            # leaves this call on the default persona rather than failing it.
            agent_config = agents_store.default_store().call_config(studio_agent)
        if agent_config:
            limit = min(limit, agent_config["max_secs"])
        # Only passed when it is not the default, so a call with nothing to say about language
        # is run exactly as it was before there was a choice.
        chosen = language.clean_mode(call.get("language"))
        extra = {"language": chosen} if chosen != language.DEFAULT else {}
        await _run_call(websocket, env("WEBHOOK_SECRET"), caller, persona_path, limit,
                        agent_config=agent_config, outbound=bool(call.get("outbound")), **extra)
    finally:
        ws_limiter().release(slot)


_HOST = re.compile(r"^[A-Za-z0-9.:-]{1,64}$")


def bind_host() -> str:
    """Where the server listens: this machine only, unless SERVER_HOST says otherwise (a
    container or a proxy in front sets 0.0.0.0). It used to listen on every interface, so
    anyone on the same network could reach it around the tunnel."""
    wanted = (os.getenv("SERVER_HOST") or "").strip()
    return wanted if _HOST.match(wanted) else "127.0.0.1"


# Background reports to the Studio, kept so they are not collected before they finish.
_background: set[asyncio.Task] = set()


def _keep(task: asyncio.Task) -> None:
    _background.add(task)
    task.add_done_callback(_background.discard)


# The recording notice, synthesised at startup (warm_up) and sent the instant a
# call's stream opens; see notice_audio.py. None: calls speak it the normal way.
_prespoken_notice: notice_audio.PrespokenNotice | None = None
NOTICE_SYNTH_TIMEOUT_SECS = 20.0


def prespoken_for_call() -> notice_audio.PrespokenNotice | None:
    """The cached notice, only if it is still the words this call should hear."""
    notice = _prespoken_notice
    return notice if notice and notice.text == recording_notice_text() else None


def persona_text_for_call(agent_config: dict | None = None) -> str | None:
    """The prompt this call uses, read fresh for each call: the Studio agent's
    prompt in use, else the prompt saved for our number before agents existed.

    It wins over an outbound call's --agent: the Studio is where the owner
    decides what callers hear. None (nothing saved, or the store unreadable)
    keeps the persona the call would have had anyway.
    """
    if agent_config and agent_config.get("prompt"):
        logger.info(f"Using the Studio agent {agent_config['agent_id']}")
        return agent_config["prompt"]
    text = prompt_store.prompt_for_our_number()
    if text:
        logger.info(f"Using the prompt saved for {prompt_store.our_number()}")
    return text


def plivo_auth() -> tuple[str | None, str | None]:
    """Plivo credentials for hanging up and transferring: the ones saved on the
    admin page if any, else .env, so a token rotated there is used here too."""
    return numbers_store.plivo_credentials()


def from_agent(agent_config: dict | None) -> dict:
    """The agent's published Call settings, named the way the call takes them.

    One place, so a setting added in the Studio cannot be saved, published and then quietly
    dropped here. A call with no agent (a local run, or the Studio unreachable) gets None for
    each, and build_worker falls back to this server's own defaults.
    """
    c = agent_config or {}
    return {
        "agent_id": c.get("agent_id"),
        "tool_names": c.get("tools"),
        "opening_line": c.get("opening_line"),
        "keyterms": c.get("keyterms"),
        "silence": c.get("silence"),
        "capture_fields": c.get("capture_fields"),
        "custom_tools": c.get("custom_tools"),
        "on_machine": c.get("voicemail"),
        "voice": c.get("voice"),
    }


async def _run_call(
    websocket: WebSocket,
    token: str | None,
    caller: str | None,
    persona_path: str | None,
    limit: float,
    agent_config: dict | None = None,
    language: str = "auto",
    outbound: bool = False,
) -> None:
    await websocket.accept()

    start = await read_start(websocket)
    stream_id, call_id = start.get("streamId"), start.get("callId")
    # The first thing on the line, before any provider has connected: the caller
    # hears the agent within ~0.5s of picking up instead of ~1.8s.
    notice_prespoken = None
    if notice := prespoken_for_call():
        for message in notice.messages(stream_id):
            await websocket.send_text(message)
        notice_prespoken = (notice, time.monotonic())
        logger.info(f"Call {call_id}: recording notice sent ({notice.duration_secs:.2f}s)")
    logger.info(f"Call {call_id} connected on stream {stream_id}")

    auth_id, auth_token = plivo_auth()
    serializer = FailOpenPlivoSerializer(
        stream_id=stream_id,
        call_id=call_id,
        auth_id=auth_id,
        auth_token=auth_token,
        params=PlivoFrameSerializer.InputParams(sample_rate=PIPELINE_INPUT_RATE),
    )
    transport = FastAPIWebsocketTransport(
        websocket,
        FastAPIWebsocketParams(
            audio_in_enabled=True,
            audio_out_enabled=True,
            add_wav_header=False,
            serializer=serializer,
            # What the caller hears behind the agent: the agent's own Call setting.
            audio_out_mixer=ambience.for_call(agent_config),
        ),
    )
    async def hand_to_human() -> None:
        await request_transfer(
            auth_id, auth_token, call_id,
            f"https://{env('PUBLIC_HOST')}/transfer?token={quote(token)}",
        )

    async def abort(spoken: bool) -> None:
        # Not spoken means the caller heard nothing: leave the line to Plivo.
        serializer.fail_open = not spoken
        await worker.cancel(reason="provider failure")

    sink = studio_link.EventSink(call_id or "")
    sink.start()
    org_id = agent_config.get("org_id") if agent_config else None
    # Tell the Studio which agent this call is on as it starts, in the background and never
    # waited for. Every tool the Studio runs looks the organization up from the call; without
    # this it learned the agent only at hang-up, so on an inbound call they all failed while
    # it lasted (2026-11-22).
    if agent_config and call_id and studio_link.configured():
        told = studio_link.report_outcome(call_id, {"agent_id": agent_config["agent_id"]})
        _keep(asyncio.create_task(told))

    async def report_error(level: str, source: str, message: str) -> None:
        await studio_link.report_error(level, source, message, call_id=call_id, org_id=org_id)

    async def report_lead(lead: dict) -> None:
        await studio_link.report_lead(lead, org_id=org_id)

    async def save_answer(*, field_key: str, said: str, turn: int, confirmed: bool) -> dict:
        return await studio_link.save_answer(
            call_id, field_key=field_key, said=said, turn=turn, confirmed=confirmed)

    async def run_studio_tool(name: str, **args) -> dict:
        return await studio_link.run_tool(call_id, name, **args)

    async def run_their_own_tool(name: str, values: dict) -> dict:
        return await studio_link.run_custom_tool(call_id, name, values)

    async def report_recording(path: str, size: int, mime: str) -> None:
        await studio_link.report_recording(call_id, path, size, mime)

    async def upload_recording(path) -> None:
        await recording_upload.upload_recording(
            path, recording_upload.object_name(call_id or path.stem), report=report_recording)

    # end_call's backstop (duration_limit.end_after_goodbye): started once, when the agent hangs up,
    # and given the same steps as the ceiling once those exist below.
    ending: dict = {}

    def on_end_call() -> None:
        if "task" not in ending and "steps" in ending:
            ending["task"] = asyncio.create_task(end_after_goodbye(
                goodbye_grace(), ending["steps"], quiet_for=worker.quiet_for,
                record=lambda name, **f: worker.transcript.event(name, **f)))

    worker = build_worker(
        transport, PipelineParams(audio_in_sample_rate=PIPELINE_INPUT_RATE), call_id=call_id,
        on_end_call=on_end_call,
        **from_agent(agent_config),
        org_id=org_id,
        caller_number=clean_caller(caller),
        on_abort=abort,
        persona_path=persona_path,
        transfer=hand_to_human if transfer_number() else None,
        recording_sample_rate=PHONE_LINE_RATE,
        outbound=outbound,
        persona_text=persona_text_for_call(agent_config),
        language_mode=language,
        save_answer=save_answer,
        run_tool=run_studio_tool,
        run_custom_tool=run_their_own_tool,
        notice_prespoken=notice_prespoken,
        transcript_sink=sink,
        report_error=report_error,
        report_lead=report_lead,
        recording_upload=upload_recording,
    )
    if agent_config:
        worker.transcript.event("call_agent", agent_id=agent_config["agent_id"],
                                version=agent_config.get("version"))

    async def cancel_pipeline() -> None:
        await worker.cancel(reason="maximum call duration")

    # The ceiling runs beside the call, not inside it, so a stuck pipeline cannot
    # stop it. Order: stop the billing at Plivo first, then tear down our side.
    # If the hang-up request fails, closing the stream still ends the call: Plivo
    # moves on to the <Speak> after it, then finishes.
    cutoff_fired = asyncio.Event()

    def on_cutoff(name: str, **fields) -> None:
        cutoff_fired.set()  # first, so a failing transcript cannot hide that it fired
        worker.transcript.event(name, **fields)

    steps = teardown_steps(hang_up=serializer.hang_up, worker=worker, close_stream=websocket.close,
                           cancel_pipeline=cancel_pipeline)
    ending["steps"] = steps
    guard = asyncio.create_task(enforce_max_duration(limit, steps, record=on_cutoff))
    logger.info(f"Call {call_id} will be ended after at most {limit:g}s")

    @transport.event_handler("on_client_disconnected")
    async def hung_up(transport, client):
        logger.info(f"Call {call_id} ended by the caller")
        await worker.cancel()

    # uvicorn owns the process's signals; a runner per call must not steal them.
    try:
        await WorkerRunner(handle_sigint=False).run(worker)
    finally:
        if cutoff_fired.is_set():
            # Cancelling the pipeline is how the cutoff ends this handler, but it is
            # only part-way through its steps: the stream still has to be closed
            # explicitly, and returning from here does not do that reliably. Let it
            # finish, within the time its own step timeouts allow.
            try:
                await asyncio.wait_for(guard, CUTOFF_FINISH_SECS)
            except TimeoutError:
                logger.error("The maximum-duration cutoff did not finish; leaving it")
        else:
            guard.cancel()
        finish_recording(worker)
        if "task" in ending and not ending["task"].done():
            # the call ended by itself after its goodbye; nothing left to do
            ending["task"].cancel()
        # Normally closed after the summary (main.py); this catches a call whose
        # teardown never got that far, so its sender does not run on forever.
        asyncio.create_task(_close_sink_later(sink))
    logger.info(f"Call {call_id} finished")


def teardown_steps(*, hang_up, worker, close_stream, cancel_pipeline=None) -> list:
    """The steps that end a call from beside the pipeline (the ceiling and end_call's backstop).

    The recording is saved by a step of its own: when the pipeline is stuck the handler's cleanup
    may never run, and the audio would stay unfinished and never be uploaded (call e1a4052f)."""
    async def cancel() -> None:
        await worker.cancel(reason="maximum call duration")

    async def save_recording() -> None:
        finish_recording(worker)

    async def close_record() -> None:
        # Writes the call's closing line, which is what takes it off the Studio's Live page.
        worker.transcript.end()

    return [
        ("hang up via Plivo", hang_up),
        ("cancel the pipeline", cancel_pipeline or cancel),
        ("close the stream", close_stream),
        ("save the recording", save_recording),
        ("close the call's record", close_record),
    ]


def finish_recording(worker) -> None:
    """Close the call's recording, which saves and uploads it.

    Normally done when the pipeline finishes; a call cancelled by a guard never
    gets there (c8f8d8ab), so the handler does it too."""
    recorder = getattr(worker, "recorder", None)
    if recorder is not None:
        try:
            recorder.close()
        except Exception as e:  # noqa: BLE001 - never let the recording break the teardown
            logger.error(f"Could not close the recording: {e!r}")


SINK_GRACE_SECS = 90.0  # longer than any summary's own deadline


async def _close_sink_later(sink) -> None:
    await asyncio.sleep(SINK_GRACE_SECS)
    await sink.close()


async def agent_config_for(agent_id: str | None = None, number: str | None = None,
                           caller: str | None = None) -> dict | None:
    """The Studio agent for a call: by its id (outbound) or by our number (inbound).
    Read from the Studio when it is linked; if it cannot answer, from
    data/agents.json, so a Studio that is down never stops a call ringing."""
    store = agents_store.default_store()
    if studio_link.configured():
        try:
            return await studio_link.call_config(agent_id=agent_id, number=number, caller=caller)
        except studio_link.StudioUnavailable as e:
            logger.warning(f"The Studio did not answer ({e}); using the local agents")
    if agent_id is None:
        agent_id = store.agent_for_number(number)
    return store.call_config(agent_id)


WARMUP_TIMEOUT_SECS = 5.0


async def warm_up() -> None:
    """Pay the first-use costs at startup, not on the first caller's first turn.

    Loads the VAD and turn-analysis models and makes one free authenticated request
    to Groq, so DNS, TLS and the credentials are known good before a call arrives.
    Each call still opens its own provider connections (Pipecat owns those); this
    does not pool them. A failure is logged, never fatal: the server is still useful.
    """
    from main import build_turn_strategies, build_vad

    started = time.perf_counter()
    global _prespoken_notice
    if text := recording_notice_text():
        # Bounded as a whole: a voice that hangs must never keep the server from
        # answering calls. Without the cache, calls speak the notice the old way.
        try:
            _prespoken_notice = await asyncio.wait_for(
                notice_audio.synthesise(text, build_tts(), 24000), NOTICE_SYNTH_TIMEOUT_SECS)
        except TimeoutError:
            logger.warning("Caching the recording notice timed out; calls will speak it")
            _prespoken_notice = None
        except (Exception, SystemExit) as e:  # noqa: BLE001 - build_tts exits on bad config
            # Warm-up never takes the server down; the notice is spoken the old way.
            logger.warning(f"Could not cache the recording notice ({type(e).__name__})")
            _prespoken_notice = None
        if _prespoken_notice:
            logger.info(f"Recording notice cached: {_prespoken_notice.duration_secs:.2f}s, "
                        "sent the moment each call opens")
    build_vad()
    build_turn_strategies().stop  # noqa: B018 - constructs the turn-analysis model
    key = env("GROQ_API_KEY")
    if key:
        log_groq_call("server.warm_up", "GET /openai/v1/models (no chat model)")
        try:
            timeout = aiohttp.ClientTimeout(total=WARMUP_TIMEOUT_SECS)
            async with aiohttp.ClientSession(timeout=timeout) as session:
                async with session.get(
                    "https://api.groq.com/openai/v1/models",
                    headers={"Authorization": f"Bearer {key}"},
                ) as r:
                    if r.status != 200:
                        logger.warning(f"Warm-up: Groq answered HTTP {r.status}; check the key")
        except (TimeoutError, aiohttp.ClientError) as e:
            logger.warning(f"Warm-up: Groq not reachable ({type(e).__name__})")
    logger.info(f"Warm-up finished in {time.perf_counter() - started:.2f}s")


def check_region() -> None:
    """Real calls belong in Mumbai: every turn crosses the network three times."""
    region = env("DEPLOY_REGION")
    if region == "ap-south-1":
        logger.info("Deploy region: ap-south-1")
    else:
        logger.warning(
            f"DEPLOY_REGION is {region or 'unset'}, not ap-south-1. Fine for local "
            "testing; before real traffic, host in Mumbai (see CLAUDE.md)."
        )


_SECRET_IN_URL = re.compile(r"\b(token|stream|secret)=[^&\s\"']*")


class MaskSecrets(logging.Filter):
    """Masks token=, stream= and secret= in a log line. uvicorn's access log
    writes each webhook's full URL, which carried WEBHOOK_SECRET (leaked twice
    on 2026-10-25 through a grep of the log)."""

    def filter(self, record: logging.LogRecord) -> bool:
        mask = lambda v: _SECRET_IN_URL.sub(r"\1=***", v) if isinstance(v, str) else v  # noqa: E731
        if record.name == "uvicorn.access" and isinstance(record.args, tuple):
            # Its formatter reads the pieces (client, method, path, ...): mask each.
            record.args = tuple(mask(a) for a in record.args)
            return True
        # Anything else is formatted first: a secret can arrive after "token=%s".
        try:
            text = record.getMessage()
        except (TypeError, ValueError):
            text = f"{record.msg} {record.args}"
        record.msg, record.args = mask(text), None
        return True


def uvicorn_log_config() -> dict:
    """uvicorn's own logging, with every handler passing through MaskSecrets."""
    config = copy.deepcopy(uvicorn.config.LOGGING_CONFIG)
    config.setdefault("filters", {})["mask_secrets"] = {"()": MaskSecrets}
    for handler in config["handlers"].values():
        handler["filters"] = [*handler.get("filters", []), "mask_secrets"]
    return config


def log_level() -> str:
    level = (os.getenv("LOG_LEVEL") or "INFO").upper()
    return level if level in {"TRACE", "DEBUG", "INFO", "WARNING", "ERROR"} else "INFO"


def main() -> None:
    load_dotenv()
    logger.remove()
    logger.add(sys.stderr, level=log_level())
    ensure_ca_bundle()
    require_env("WEBHOOK_SECRET", "PUBLIC_HOST", "PLIVO_AUTH_ID", "PLIVO_AUTH_TOKEN")
    try:
        logger.info(f"Calls are capped at {configured_ceiling():g}s")
        recording_retention_days()  # checked here so a bad value stops the server at once
    except ValueError as e:
        logger.error(str(e))
        raise SystemExit(1) from e
    check_region()
    if transfer_number():
        logger.info("Transfer to a human is available")
    try:
        asyncio.run(warm_up())
    except Exception as e:
        logger.warning(f"Warm-up failed: {type(e).__name__}")
    uvicorn.run(app, host=bind_host(), port=int(os.getenv("PORT") or 8000),
                log_config=uvicorn_log_config())


if __name__ == "__main__":
    main()
