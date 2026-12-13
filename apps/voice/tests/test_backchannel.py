"""Short acknowledgements while the caller is still talking ("जी", "mm-hmm")."""

import backchannel


def make(**kw):
    clock = kw.pop("clock", [0.0])
    opts = {"after_secs": 2.0, "gap_secs": 6.0, "now": lambda: clock[0]}
    return backchannel.Backchannel(**{**opts, **kw}), clock


def test_it_says_nothing_until_the_caller_has_been_going_a_while():
    b, clock = make()
    b.caller_started()
    assert b.heard("मेरा नाम आदित्य है") is None
    clock[0] = 2.5
    assert b.heard("मेरा नाम आदित्य है और मैं") == "जी"


def test_it_answers_in_the_language_the_caller_is_speaking():
    b, clock = make()
    b.caller_started()
    clock[0] = 2.5
    assert b.heard("so I was saying that the payment") == "mm-hmm"


def test_it_does_not_chatter_over_every_sentence():
    b, clock = make()
    b.caller_started()
    clock[0] = 2.5
    assert b.heard("बात यह है कि मैं अगले हफ़्ते") is not None
    clock[0] = 4.0
    assert b.heard("बात यह है कि मैं अगले हफ़्ते भुगतान") is None  # inside the gap
    clock[0] = 9.0
    assert b.heard("और फिर मैं आपको बता दूँगा कि कैसे") is not None


def test_a_short_answer_is_left_alone():
    b, clock = make()
    b.caller_started()
    clock[0] = 9.0
    assert b.heard("हाँ") is None


def test_the_clock_restarts_with_each_new_turn():
    b, clock = make()
    b.caller_started()
    clock[0] = 2.5
    assert b.heard("this is a long sentence from the caller") is not None
    clock[0] = 20.0
    b.caller_stopped()
    b.caller_started()
    assert b.heard("another long sentence from the caller here") is None


def test_the_words_are_the_deployments_to_choose(monkeypatch):
    monkeypatch.setenv("BACKCHANNEL", "on")
    monkeypatch.setenv("BACKCHANNEL_WORDS", "हम्म")
    clock = [0.0]
    b = backchannel.from_env(now=lambda: clock[0])
    b.caller_started()
    clock[0] = 99.0
    assert b.heard("एक लंबा वाक्य जो काफ़ी देर तक चलता रहता है") == "हम्म"


def test_it_is_off_unless_the_deployment_asks_for_it(monkeypatch):
    monkeypatch.delenv("BACKCHANNEL", raising=False)
    assert backchannel.from_env() is None


def test_a_flood_of_words_still_costs_one_sound_at_most():
    b, clock = make()
    b.caller_started()
    clock[0] = 5.0
    said = [b.heard("word " * 500) for _ in range(200)]
    assert len([s for s in said if s]) == 1
