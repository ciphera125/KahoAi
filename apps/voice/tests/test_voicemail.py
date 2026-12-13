"""An outbound call that reaches an answering machine is hung up, not talked to."""

import voicemail


def test_an_answering_machine_is_recognised_in_either_language():
    for line in ("You have reached the voicemail of Aditya. Please leave a message.",
                 "The person you are calling is not available right now",
                 "आप जिस नंबर पर कॉल कर रहे हैं वह अभी उपलब्ध नहीं है",
                 "कृपया बीप के बाद अपना संदेश रिकॉर्ड करें"):
        assert voicemail.looks_like_voicemail(line), line


def test_a_person_answering_is_never_mistaken_for_one():
    for line in ("Hello?", "हाँ जी बोलिए", "Who is this?", "Yes, this is Aditya speaking",
                 "मैं अभी busy हूँ, बाद में बात करते हैं", "I am not available tomorrow",
                 "Sorry, I can't talk right now", "मुझे message भेज दीजिए"):
        assert not voicemail.looks_like_voicemail(line), line


def test_it_decides_once_and_only_while_the_greeting_could_still_be_playing():
    clock = [0.0]
    watch = voicemail.VoicemailWatch(window_secs=15, now=lambda: clock[0])
    assert watch.heard("Hello?") is False
    clock[0] = 5.0
    assert watch.heard("Please leave a message after the tone") is True
    assert watch.heard("Please leave a message after the tone") is False  # only once


def test_after_the_window_a_machine_phrase_no_longer_ends_the_call():
    clock = [0.0]
    watch = voicemail.VoicemailWatch(window_secs=15, now=lambda: clock[0])
    clock[0] = 20.0
    assert watch.heard("please leave a message") is False


def test_an_inbound_call_is_never_watched(monkeypatch):
    monkeypatch.setenv("VOICEMAIL_DETECTION", "on")
    assert voicemail.watch_for(outbound=False, on_machine="hang_up") is None
    assert voicemail.watch_for(outbound=True, on_machine="hang_up") is not None


# The Studio already has a Call setting for this ("If an answering machine picks up"), and it
# is what decides. Hanging up is never the default: the setting starts at "carry on and speak".
def test_only_an_agent_told_to_hang_up_is_watched():
    assert voicemail.watch_for(outbound=True, on_machine="hang_up") is not None
    assert voicemail.watch_for(outbound=True, on_machine="talk") is None
    assert voicemail.watch_for(outbound=True, on_machine=None) is None
    assert voicemail.watch_for(outbound=False, on_machine="hang_up") is None


def test_the_server_can_still_switch_it_off_everywhere(monkeypatch):
    monkeypatch.setenv("VOICEMAIL_DETECTION", "off")
    assert voicemail.watch_for(outbound=True, on_machine="hang_up") is None
