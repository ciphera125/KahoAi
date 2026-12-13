"""end_call hangs up once the goodbye has been heard, not after a fixed wait (2026-12-13, call
cb271004: the graceful end stuck and the caller sat through 8s of silence after "goodbye")."""

import asyncio

import duration_limit
import resilience


def run(quiet_for, grace=1.0, linger=0.05):
    ran = []

    async def hang_up():
        ran.append("hang up")

    async def go():
        start = asyncio.get_running_loop().time()
        await duration_limit.end_after_goodbye(
            grace, [("hang up", hang_up)], quiet_for=quiet_for, linger=linger)
        return asyncio.get_running_loop().time() - start

    return asyncio.run(go()), ran


def test_it_hangs_up_as_soon_as_the_agent_has_gone_quiet():
    took, ran = run(lambda: 10.0)
    assert ran == ["hang up"] and took < 0.5


def test_it_never_cuts_the_goodbye_off_while_it_is_being_said():
    calls = []

    def quiet_for():  # speaking for the first few checks, then quiet
        calls.append(1)
        return 0.0 if len(calls) < 4 else 10.0

    took, ran = run(quiet_for)
    assert ran == ["hang up"] and len(calls) >= 4


def test_an_agent_that_never_goes_quiet_is_still_hung_up_on():
    took, ran = run(lambda: 0.0, grace=0.3)
    assert ran == ["hang up"] and 0.3 <= took < 1


def test_the_speaking_clock():
    t = [100.0]
    clock = resilience.SpeakingClock(now=lambda: t[0])
    clock.started()
    t[0] = 105.0
    assert clock.quiet_for() == 0.0
    clock.stopped()
    t[0] = 108.0
    assert clock.quiet_for() == 3.0
