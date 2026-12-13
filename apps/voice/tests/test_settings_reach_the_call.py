"""Everything a customer sets under Call settings has to reach the call itself.

The Studio saves a draft, publishing copies it to the live version, and the phone server reads
that through /internal/v1/call-config. This is the last step: what the call is actually built
with. One mapping, in one place, so a new setting cannot be quietly dropped here.
"""

import inspect

import main
import server

PUBLISHED = {
    "agent_id": "ag_78c60bb4ce72",
    "org_id": "org_76e97758549c",
    "tools": ["end_call", "save_answer"],
    "opening_line": "Namaste, Riya here.",
    "keyterms": ["Dr. Mehta"],
    "silence": {"enabled": True, "after_secs": 7, "times": 3, "message": "", "hang_up": True},
    "capture_fields": [{"key": "pay_date", "ask": "When will you pay?", "kind": "date"}],
    "custom_tools": [{"name": "check_policy"}],
    "voicemail": "hang_up",
    "background_sound": "call_center",
    "voice": "ritika",
}


def test_every_published_setting_is_handed_to_the_call():
    assert server.from_agent(PUBLISHED) == {
        "agent_id": "ag_78c60bb4ce72",
        "tool_names": ["end_call", "save_answer"],
        "opening_line": "Namaste, Riya here.",
        "keyterms": ["Dr. Mehta"],
        "silence": PUBLISHED["silence"],
        "capture_fields": PUBLISHED["capture_fields"],
        "custom_tools": PUBLISHED["custom_tools"],
        "on_machine": "hang_up",
        "voice": "ritika",
    }


def test_a_call_with_no_agent_at_all_still_builds():
    assert set(server.from_agent(None).values()) == {None}


def test_the_call_takes_each_one_by_that_name():
    taken = inspect.signature(main.build_worker).parameters
    for name in server.from_agent(PUBLISHED):
        assert name in taken, name


def test_the_background_sound_is_the_one_the_agent_published():
    assert server.ambience.for_call(PUBLISHED).sound == "call_center"
