"""Keep a live call from going silent when a provider fails.

Without this, a dead STT, LLM or TTS leaves the pipeline running and the caller
listening to nothing, with no idea whether to wait or hang up. The rules here
turn every way a call can go quiet into something defined:

1. A role (stt, llm, tts) with a backup provider fails over to it. That part is
   Pipecat's ServiceSwitcher; this module only watches the result.
2. A role with no usable service left ends the call deliberately: a spoken
   apology if TTS still works, otherwise the line is handed to Plivo's own
   text-to-speech (see server.py), so the caller hears something either way.
3. Errors that never mark a service unusable are caught by a rate check: too
   many in a short window counts as failure. The voice is the exception: a TTS
   that refuses a request (a 402, a spent quota) still calls itself usable, so
   Pipecat's switcher never moves off it, and the caller would hear nothing for
   the whole response deadline. One such error moves the call to the backup
   voice at once, and the voice that failed is not switched back to.
   After any voice switch, a reply the caller is still owed (nothing has been
   spoken since their turn) is asked for again, so the backup says it.
4. Failures that raise no error at all, such as a hung request, are caught by a
   response deadline: after the caller finishes speaking, the bot must start
   talking within RESPONSE_DEADLINE_SECS, and missing it twice in a row ends the
   call.

An apology interrupts whatever is under way, which also cancels a hung request,
and the call is cancelled once the caller has heard it. It is not ended with an
EndFrame: Pipecat waits, with no time limit, for an EndFrame to cross the whole
pipeline before it will act on a cancel, so an EndFrame stuck behind a hung
request blocked every way of ending the call (seen live, 2026-10-02).

Everything is recorded in the call transcript as a `call_failed` event with the
role and reason, never with call content.
"""

import asyncio
import re
import time
from collections import deque
from collections.abc import Awaitable, Callable

from loguru import logger
from pipecat.frames.frames import BotStartedSpeakingFrame, BotStoppedSpeakingFrame
from pipecat.observers.base_observer import BaseObserver, FramePushed
from pipecat.processors.frame_processor import FrameDirection
from pipecat.utils.errors import ErrorCategory

DEFAULT_FILLER = "One moment."
# Speak the filler if the reply is this slow, well before the deadline gives up.
FILLER_AFTER_SECS = 3.0
# After a voice switch, how long to wait for the new voice before asking again.
RETRY_AFTER_SECS = 1.0

DEFAULT_APOLOGY = "Sorry, we're having a technical problem. Please call back in a few minutes."

ERROR_THRESHOLD = 3
ERROR_WINDOW_SECS = 20.0
RESPONSE_DEADLINE_SECS = 10.0
MAX_MISSED_RESPONSES = 2
# How long, from queueing it, to let the apology play before cutting the call regardless.
APOLOGY_BACKSTOP_SECS = 10.0


# Provider errors can carry request headers, URLs and echoed credentials. What is
# logged and stored keeps only the first sentence-ish part, scrubbed of anything
# that looks like a secret; the full error stays in the (unstored) process log.
_SECRETS = re.compile(
    # a header carrying a credential, with or without its scheme: "Authorization: Bearer abc"
    r"(?i)\b(?:proxy-)?authorization\b['\"]?\s*[:=]\s*(?:(?:bearer|basic|token)\s+)?[^\s,;'\"}]+"
    # a scheme and its credential anywhere: "Bearer abc123"
    r"|\b(?:bearer|token|basic)\s+[A-Za-z0-9._~+/=-]{6,}"
    # a credential written name=value or name: value (api_key, auth_token, password ...)
    r"|\b[\w-]*(?:api[_-]?key|token|secret|passw(?:or)?d)\b['\"]?\s*[:=]\s*[^\s,;'\"}]+"
    # the shapes the providers' own keys take, wherever they turn up
    r"|\b(?:sk|gsk|pk|rk)[-_][A-Za-z0-9_-]{6,}"
)


def safe_reason(text: object, limit: int = 160) -> str:
    text = str(text or "unknown error")
    for marker in (" headers:", " Headers:", "{"):
        text = text.split(marker, 1)[0]
    text = _SECRETS.sub("[REDACTED]", text).strip(" ,:(")
    return (text[:limit] + "...") if len(text) > limit else text


_ROLE_NAMES = {"stt": "speech-to-text (STT)", "llm": "language model (LLM)", "tts": "voice (TTS)"}


def plain_reason(text: object, role: str) -> str:
    """A provider failure in words a person can act on (no balance, bad key, rate limit).

    Provider errors are JSON, headers and codes; `safe_reason` cuts them to something safe but
    often cryptic. Money, key and limit problems are the ones fixed in a minute, so they are
    named. Anything else falls back to `safe_reason`."""
    raw = str(text or "")
    low = raw.lower()
    who = f"The {_ROLE_NAMES.get(role, role)} provider"
    if re.search(r"\b402\b|insufficient|out of credit|quota|billing|payment required", low):
        return f"{who} has insufficient balance. Add credit with that provider."
    if re.search(r"\b40[13]\b|unauthori[sz]ed|invalid api key|forbidden", low):
        return f"{who} rejected its API key. Check the key in the settings."
    if re.search(r"\b429\b|rate limit|too many requests", low):
        return f"{who} is limiting this account for a moment."
    return safe_reason(raw)


class CallHealth:
    """Watches one call. Each callback is supplied by whoever built the pipeline.

    roles:        role name -> the services that can do it, primary first
    record:       write a marker to the transcript, record(event, **fields)
    interrupt_and_say: stop whatever the bot is doing (a hung request included) and
                  speak text; this ends the call once the caller has heard it
    abort:        stop the call now; spoken says whether the caller heard an apology
    switch_to:    force a role over to another of its services
    say:          speak text without ending the call (the "one moment" filler); optional
    wrappers:     role -> processors that stand for the whole role (a ServiceSwitcher).
                  Its own error means every service behind it has been tried.
    """

    def __init__(
        self,
        roles: dict[str, list],
        *,
        record: Callable[..., None],
        report_error: Callable[[str, str, str], Awaitable[None]] | None = None,
        interrupt_and_say: Callable[[str], Awaitable[None]],
        abort: Callable[[bool], Awaitable[None]],
        switch_to: Callable[[object], Awaitable[None]] | None = None,
        say: Callable[[str], Awaitable[None]] | None = None,
        retry_reply: Callable[[], Awaitable[None]] | None = None,
        retry_after_secs: float = RETRY_AFTER_SECS,
        filler: str = DEFAULT_FILLER,
        filler_for: Callable[[], str] | None = None,
        filler_after_secs: float = FILLER_AFTER_SECS,
        wrappers: dict[str, list] | None = None,
        apology: str = DEFAULT_APOLOGY,
        error_threshold: int = ERROR_THRESHOLD,
        error_window_secs: float = ERROR_WINDOW_SECS,
        response_deadline_secs: float = RESPONSE_DEADLINE_SECS,
        max_missed_responses: int = MAX_MISSED_RESPONSES,
        apology_backstop_secs: float = APOLOGY_BACKSTOP_SECS,
        recheck_secs: float = 0.5,
        clock: Callable[[], float] = time.monotonic,
    ):
        self._roles = roles
        self._wrappers = wrappers or {}
        self._record = record
        self._report_error = report_error
        self._interrupt_and_say = interrupt_and_say
        self._abort = abort
        self._switch_to = switch_to
        self._say = say
        self._retry_reply = retry_reply
        self._retry_after = retry_after_secs
        # Voices moved off after refusing a request; never switched back to.
        self._abandoned: set[int] = set()
        self._filler = filler
        # Chooses the line at the moment it is said, so it can follow the caller.
        self._filler_for = filler_for
        self._filler_after = filler_after_secs
        # True from the moment the filler is queued until its own audio starts, so
        # that audio is not mistaken for the reply and does not disarm the deadline.
        self._filler_pending = False
        self._apology = apology
        # None, then "queued", "playing" (its audio started) and "heard" (it stopped).
        self._apology_state: str | None = None
        self._ended = False
        # after_next_speech(): what to run once the bot's next speech has played.
        self._after_speech: Callable[[], Awaitable[None]] | None = None
        self._after_speech_started = False
        self._threshold = error_threshold
        self._window = error_window_secs
        self._deadline = response_deadline_secs
        self._max_missed = max_missed_responses
        self._backstop = apology_backstop_secs
        self._recheck_secs = recheck_secs
        self._rechecks: set[asyncio.Task] = set()
        self._closed = False
        self._clock = clock
        self._errors: dict[str, deque] = {role: deque() for role in roles}
        self._missed = 0
        self._watch_task: asyncio.Task | None = None
        self._backstop_task: asyncio.Task | None = None
        self.failed: str | None = None

    # -- helpers ---------------------------------------------------------------

    def _role_of(self, processor) -> str | None:
        for role, services in self._roles.items():
            if any(processor is s for s in services):
                return role
        for role, wrappers in self._wrappers.items():
            if any(processor is w for w in wrappers):
                return role
        return None

    def _usable(self, role: str) -> bool:
        return any(s.is_usable for s in self._roles.get(role, []))

    def _other_usable(self, role: str, processor):
        for s in self._roles.get(role, []):
            if s is not processor and s.is_usable and id(s) not in self._abandoned:
                return s
        return None

    async def _report(self, level: str, source: str, message: str) -> None:
        """Mirrors _record into the Studio's Error Logs; never raises into a
        health check (a reporting failure must not look like a provider one)."""
        if self._report_error is None:
            return
        try:
            await self._report_error(level, source, message)
        except Exception as e:
            logger.warning(f"Could not report {source} failure to the Studio: {e!r}")

    # -- provider errors -------------------------------------------------------

    async def on_error(self, frame) -> None:
        """Feed every ErrorFrame that reaches the pipeline worker through here."""
        if self.failed or self._closed:
            return
        # A tool that raised says nothing about whether a provider is healthy.
        if getattr(frame, "category", None) == ErrorCategory.APPLICATION:
            return
        role = self._role_of(getattr(frame, "processor", None))
        if role is None:
            return

        processor = frame.processor
        why = plain_reason(frame.error, role)
        if not self._usable(role):
            await self.fail(role, f"no usable {role} service left ({why})")
            return
        # A provider's error can arrive a moment before the flag that marks it
        # unusable is set, so look again shortly rather than trust one reading.
        task = asyncio.create_task(self._recheck(role, why))
        self._rechecks.add(task)
        task.add_done_callback(self._rechecks.discard)
        if any(processor is w for w in self._wrappers.get(role, [])):
            return  # a wrapper's error is only worth the recheck above
        if not processor.is_usable:
            # Permanent failure but a backup exists: Pipecat's switcher is
            # already failing over, so there is nothing to do but note it.
            logger.warning(f"{role} provider is down; relying on its backup")
            self._record("provider_failover", role=role)
            await self._report("warn", role,
                               f"{role} provider is down ({why}); relying on its backup")
            return

        if id(processor) in self._abandoned:
            return  # already moved off it; what it says now changes nothing
        if role == "tts" and self._switch_to is not None:
            backup = self._other_usable(role, processor)
            if backup is not None:
                logger.error(f"The voice refused a request ({why}); switching to the backup")
                self._abandoned.add(id(processor))
                self._record("provider_failover", role="tts", cause="tts error")
                await self._report("error", "tts",
                                   f"The voice refused a request ({why}); switched to the backup")
                await self._switch_to(backup)
                return

        # Transient errors: one or two are normal, a burst is a dead provider.
        now = self._clock()
        recent = self._errors[role]
        recent.append(now)
        while recent and now - recent[0] > self._window:
            recent.popleft()
        if len(recent) < self._threshold:
            return
        recent.clear()
        backup = self._other_usable(role, processor)
        if backup is not None and self._switch_to is not None:
            logger.error(f"{self._threshold} {role} errors in {self._window:g}s; switching")
            self._record("provider_failover", role=role, cause="repeated errors")
            await self._report("error", role,
                               f"{self._threshold} {role} errors in {self._window:g}s; switched")
            await self._switch_to(backup)
        else:
            await self.fail(role, f"{self._threshold} {role} errors within {self._window:g}s")

    async def on_switched(self, service) -> None:
        """The voice switcher moved to `service` (on its own or because we asked).
        If the caller is still owed a reply, ask for it again once the switch has
        settled, unless the new voice has started speaking by then."""
        if self.failed or self._closed or self._retry_reply is None or not self.reply_due:
            return
        task = asyncio.create_task(self._retry_if_still_owed())
        self._rechecks.add(task)
        task.add_done_callback(self._rechecks.discard)

    @property
    def reply_due(self) -> bool:
        """The caller's turn (or the call's start) is waiting for the bot to speak."""
        return self._watch_task is not None

    async def _retry_if_still_owed(self) -> None:
        try:
            await asyncio.sleep(self._retry_after)
        except asyncio.CancelledError:
            return
        if self.failed or self._closed or not self.reply_due:
            return
        logger.warning("The reply was lost with the old voice; asking for it again")
        self._record("reply_retried")
        try:
            await self._retry_reply()
        except Exception as e:
            logger.error(f"Could not ask for the reply again: {safe_reason(e)}")

    async def _recheck(self, role: str, why: str) -> None:
        try:
            await asyncio.sleep(self._recheck_secs)
        except asyncio.CancelledError:
            return
        if not self.failed and not self._closed and not self._usable(role):
            await self.fail(role, f"no usable {role} service left ({why})")

    # -- response deadline -----------------------------------------------------

    def arm(self) -> None:
        """The caller finished speaking (or the call opened): a reply is now due."""
        if self.failed or self._closed:
            return
        self.disarm(reset_misses=False)
        self._watch_task = asyncio.create_task(self._watch())

    def caller_resumed(self) -> None:
        """The caller started talking again. Whatever reply was due waits for the
        end of this turn instead, so no filler or missed reply is counted against
        a caller who only paused mid-sentence (seen live: "One moment." played
        over them). Earlier misses still count."""
        if self._filler_pending:
            return  # the filler is already on its way; its own audio ends that
        if self._watch_task:
            self._watch_task.cancel()
            self._watch_task = None

    def after_next_speech(self, then: Callable[[], Awaitable[None]]) -> None:
        """Run `then` once the bot's next speech has started and finished (the
        recording notice, before the greeting is asked for)."""
        self._after_speech = then
        self._after_speech_started = False

    def bot_started(self) -> None:
        """The bot's audio started. BotSpeechObserver calls this once per utterance."""
        if self._apology_state == "queued":
            self._apology_state = "playing"
        if self._after_speech is not None:
            self._after_speech_started = True
        self.disarm()

    async def bot_stopped(self) -> None:
        """The bot's audio stopped. If that was the apology, the call is over."""
        if self._closed:
            return
        if self._apology_state == "playing":
            self._apology_state = "heard"
            await self._end(spoken=True)
            return
        if self._after_speech is not None and self._after_speech_started and not self.failed:
            then, self._after_speech = self._after_speech, None
            try:
                await then()
            except Exception as e:
                # Whatever was meant to follow did not start: let the deadline catch the silence.
                logger.error(f"Could not continue after the bot's speech: {safe_reason(e)}")
                self.arm()

    def disarm(self, reset_misses: bool = True) -> None:
        """The bot has started speaking, so the pipeline is alive."""
        if self._filler_pending:
            # This is the filler's audio, not the reply: keep the deadline running.
            self._filler_pending = False
            return
        if self._watch_task:
            self._watch_task.cancel()
            self._watch_task = None
        if reset_misses:
            self._missed = 0

    async def _watch(self) -> None:
        try:
            remaining = self._deadline
            # A slow reply gets a spoken "one moment" rather than dead air, once.
            if self._say and self._filler and 0 < self._filler_after < self._deadline:
                await asyncio.sleep(self._filler_after)
                remaining -= self._filler_after
                await self._speak_filler()
            await asyncio.sleep(remaining)
        except asyncio.CancelledError:
            return
        self._filler_pending = False
        self._watch_task = None
        if self._closed:
            return
        self._missed += 1
        logger.warning(
            f"No reply within {self._deadline:g}s ({self._missed}/{self._max_missed} misses)"
        )
        if self._missed >= self._max_missed:
            reason = f"no reply within {self._deadline:g}s, {self._missed} times"
            await self.fail("response", reason)
        else:
            # Keep watching: a silent caller must not give a dead line more time.
            self.arm()

    async def _speak_filler(self) -> None:
        logger.warning(f"No reply after {self._filler_after:g}s; saying the filler line")
        self._record("filler_spoken", after_secs=self._filler_after)
        self._filler_pending = True
        try:
            await self._say(self._filler_for() if self._filler_for else self._filler)
        except Exception as e:
            # The deadline still runs, so a filler that cannot be spoken costs nothing.
            self._filler_pending = False
            logger.error(f"Could not queue the filler line: {safe_reason(e)}")

    # -- ending the call -------------------------------------------------------

    async def fail(self, role: str, reason: str) -> None:
        """End the call on purpose. Idempotent: only the first failure acts."""
        if self.failed:
            return
        self.failed = f"{role}: {reason}"
        self.disarm()
        logger.error(f"Call cannot continue, {self.failed}")
        self._record("call_failed", role=role, reason=reason)
        await self._report("error", role, f"Call ended: {reason}")

        # TTS being the broken part means an apology cannot be spoken by us.
        if role != "tts" and self._usable("tts"):
            self._apology_state = "queued"
            try:
                await self._interrupt_and_say(self._apology)
            except Exception as e:
                logger.error(f"Could not queue the apology: {e!r}")
                await self._end(spoken=False)
                return
            # bot_stopped() ends the call once the apology has played. If it never
            # starts, or never finishes (TTS hangs too), do not wait forever.
            self._backstop_task = asyncio.create_task(self._backstop_then_end())
        else:
            await self._end(spoken=False)

    async def _backstop_then_end(self) -> None:
        try:
            await asyncio.sleep(self._backstop)
        except asyncio.CancelledError:
            return
        self._backstop_task = None
        heard = self._apology_state == "playing"  # cut off part-way still counts
        logger.error("The apology did not finish in time; ending the call")
        await self._end(spoken=heard)

    async def _end(self, spoken: bool) -> None:
        if self._ended or self._closed:
            return
        self._ended = True
        if self._backstop_task:
            self._backstop_task.cancel()
            self._backstop_task = None
        await self._abort(spoken)

    def finished(self) -> None:
        """The pipeline has ended: stop every timer this call started."""
        self._closed = True
        self.disarm()
        for task in list(self._rechecks):
            task.cancel()
        self._rechecks.clear()
        if self._backstop_task:
            self._backstop_task.cancel()
            self._backstop_task = None


class SpeakingClock:
    """How long the agent has been silent; 0 while it is speaking."""

    def __init__(self, now=time.monotonic):
        self._now = now
        self._speaking = False
        self._quiet_since = now()

    def started(self) -> None:
        self._speaking = True

    def stopped(self) -> None:
        self._speaking = False
        self._quiet_since = self._now()

    def quiet_for(self) -> float:
        return 0.0 if self._speaking else self._now() - self._quiet_since


class BotSpeechObserver(BaseObserver):
    """Tell CallHealth when the bot's audio actually starts and stops, once each.

    Watching the audible signal, not the LLM's text, is what lets the response
    deadline catch a TTS that swallows the text and says nothing. The output
    transport announces every start and stop twice, once in each direction, and
    observers see each copy at every hop. Counted every time, the filler's own
    audio looked like the reply and stopped the deadline, so only the downstream
    copy counts, once.
    """

    def __init__(self, health: CallHealth):
        super().__init__()
        self._health = health
        self.clock = SpeakingClock()
        self._last_seen: dict[type, int] = {}

    async def on_push_frame(self, data: FramePushed) -> None:
        frame = data.frame
        kind = type(frame)
        if kind not in (BotStartedSpeakingFrame, BotStoppedSpeakingFrame):
            return
        if data.direction != FrameDirection.DOWNSTREAM or self._last_seen.get(kind) == frame.id:
            return
        self._last_seen[kind] = frame.id
        if kind is BotStartedSpeakingFrame:
            self.clock.started()
            self._health.bot_started()
        else:
            self.clock.stopped()
            await self._health.bot_stopped()
