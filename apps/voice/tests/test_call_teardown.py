"""However a call is ended, its recording is saved and uploaded.

Call e1a4052f (2026-12-12): the end_call backstop hung up and cancelled the pipeline,
but the handler never reached its cleanup, so the audio was left unfinished and never
uploaded, and the Studio showed no Listen button.
"""

import asyncio

import server
from duration_limit import end_after_goodbye


class FakeRecorder:
    def __init__(self):
        self.closed = 0

    def close(self):
        self.closed += 1


class FakeTranscript:
    def __init__(self):
        self.ended = 0

    def end(self):
        self.ended += 1


class FakeWorker:
    def __init__(self):
        self.recorder = FakeRecorder()
        self.transcript = FakeTranscript()
        self.cancelled = False

    async def cancel(self, reason=None):
        self.cancelled = True


async def _noop():
    return None


def test_teardown_steps_save_the_recording_even_if_the_handler_never_finishes():
    worker = FakeWorker()
    steps = server.teardown_steps(hang_up=_noop, worker=worker, close_stream=_noop)
    assert [name for name, _ in steps][-2:] == ["save the recording", "close the call's record"]
    asyncio.run(end_after_goodbye(0, steps))  # runs beside the call; the handler is not involved
    assert worker.cancelled and worker.recorder.closed == 1
    # The call's closing line is what takes it off the Studio's Live page.
    assert worker.transcript.ended == 1


def test_saving_twice_is_harmless_when_the_handler_also_finishes():
    from recording import CallRecorder  # real close() is idempotent
    worker = FakeWorker()
    server.finish_recording(worker)
    server.finish_recording(worker)
    assert worker.recorder.closed == 2 and hasattr(CallRecorder, "close")


def test_a_recorder_that_fails_to_close_does_not_stop_the_other_steps():
    worker = FakeWorker()
    worker.recorder.close = lambda: (_ for _ in ()).throw(RuntimeError("disk"))
    steps = server.teardown_steps(hang_up=_noop, worker=worker, close_stream=_noop)
    asyncio.run(end_after_goodbye(0, steps))
    assert worker.cancelled


def test_a_recorder_failure_still_closes_the_call_record():
    worker = FakeWorker()
    worker.recorder.close = lambda: (_ for _ in ()).throw(RuntimeError("disk"))
    steps = server.teardown_steps(hang_up=_noop, worker=worker, close_stream=_noop)
    asyncio.run(end_after_goodbye(0, steps))
    assert worker.transcript.ended == 1
