"""A hard ceiling on how long any call can run.

A call that never ends costs money on every provider (telephony, STT, LLM, TTS)
for as long as it lasts, and an outbound call can be left running by a caller
who has simply walked away. So the ceiling is enforced by a timer that does not
depend on the pipeline being healthy: it runs beside it, and when it fires it
works down a list of ways to end the call, each with its own timeout, so one
that hangs or fails cannot stop the next.

The ceiling comes from the server's own configuration. A request (an outbound
call's --max-duration) can only lower it, never raise it, so nobody holding the
webhook token can extend a call past what the operator allowed.
"""

import asyncio
import math
import os
from collections.abc import Awaitable, Callable

from loguru import logger

DEFAULT_MAX_SECS = 600.0
# Below this a call could not even finish its greeting, so it is a typo, not a policy.
FLOOR_SECS = 10.0
STEP_TIMEOUT_SECS = 10.0

Step = tuple[str, Callable[[], Awaitable[None]]]


def configured_ceiling() -> float:
    """MAX_CALL_DURATION_SECS, or the default. An invalid value is an error, not a default."""
    raw = (os.getenv("MAX_CALL_DURATION_SECS") or "").strip()
    if not raw:
        return DEFAULT_MAX_SECS
    try:
        value = float(raw)
    except ValueError:
        raise ValueError(f"MAX_CALL_DURATION_SECS={raw!r} is not a number") from None
    if not math.isfinite(value) or value < FLOOR_SECS:
        raise ValueError(f"MAX_CALL_DURATION_SECS={raw!r} must be at least {FLOOR_SECS:g}")
    return value


def resolve_max_duration(requested: float | None = None) -> float:
    """The ceiling for one call: the requested value if it is lower, otherwise the server's."""
    ceiling = configured_ceiling()
    if requested is None or not math.isfinite(requested):
        return ceiling
    return min(ceiling, max(FLOOR_SECS, requested))


async def _run_step(name: str, step: Callable[[], Awaitable[None]], timeout: float) -> bool:
    try:
        await asyncio.wait_for(step(), timeout)
    except TimeoutError:
        logger.error(f"Max duration: '{name}' did not finish within {timeout:g}s")
    except Exception as e:
        logger.error(f"Max duration: '{name}' failed: {e!r}")
    else:
        logger.info(f"Max duration: '{name}' done")
        return True
    return False


async def enforce_max_duration(
    max_secs: float,
    steps: list[Step],
    *,
    record: Callable[..., None] | None = None,
    step_timeout: float = STEP_TIMEOUT_SECS,
) -> None:
    """Sleep for `max_secs`, then end the call by every means in `steps`, in order.

    Runs as a task beside the call; cancel it when the call ends first. It does
    nothing until the time is up, and never raises.
    """
    await asyncio.sleep(max_secs)
    logger.error(f"Call exceeded the maximum duration of {max_secs:g}s; hanging up")
    if record is not None:
        try:
            record("max_duration_exceeded", limit_secs=max_secs)
        except Exception as e:
            logger.error(f"Could not record the max-duration event: {e!r}")
    for name, step in steps:
        await _run_step(name, step, step_timeout)


# How long after end_call the goodbye is given to be heard before the call is ended for certain.
DEFAULT_GOODBYE_GRACE_SECS = 8.0
# Silence after the goodbye before hanging up: long enough for the last audio to reach the phone.
GOODBYE_LINGER_SECS = 2.0


def goodbye_grace() -> float:
    """END_CALL_GRACE_SECS, or the default; anything unusable falls back to the default."""
    try:
        value = float(os.getenv("END_CALL_GRACE_SECS") or DEFAULT_GOODBYE_GRACE_SECS)
    except ValueError:
        return DEFAULT_GOODBYE_GRACE_SECS
    return value if math.isfinite(value) and 1 <= value <= 60 else DEFAULT_GOODBYE_GRACE_SECS


async def end_after_goodbye(
    grace_secs: float,
    steps: list[Step],
    *,
    record: Callable[..., None] | None = None,
    step_timeout: float = STEP_TIMEOUT_SECS,
    quiet_for: Callable[[], float] | None = None,
    linger: float = GOODBYE_LINGER_SECS,
) -> None:
    """After end_call: wait for the goodbye to be heard, then end the call by every step.

    end_call asks the pipeline to finish gracefully, and that request can be stuck
    behind whatever the pipeline is doing (call c8f8d8ab stayed open six minutes
    after its goodbye). This runs beside the pipeline, like the ceiling, so it
    cannot be stuck with it. Cancel it when the call ends first.
    """
    # With `quiet_for` (seconds the agent has been silent), hang up once the goodbye has been
    # heard; `grace_secs` is then only the longest it can take.
    loop = asyncio.get_running_loop()
    start = loop.time()
    while (waited := loop.time() - start) < grace_secs:
        if quiet_for is not None and waited >= linger and quiet_for() >= linger:
            break
        await asyncio.sleep(min(linger / 4, grace_secs - waited))
    logger.info(f"Ending the call {loop.time() - start:.1f}s after end_call")
    if record is not None:
        try:
            record("end_call_backstop", after_secs=grace_secs)
        except Exception as e:
            logger.error(f"Could not record the end-call backstop: {e!r}")
    for name, step in steps:
        await _run_step(name, step, step_timeout)
