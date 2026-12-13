"""Every tool the Studio offers must exist on the call, and do its job when it is switched on.

A tool switched on in the Studio that the phone server does not have would be offered to the
model and then refused on every turn, which is how a real call was lost (03e76a48: a prompt
named `check_policy`, the model reached for it, and every attempt was rejected).
"""

import json
import re
from pathlib import Path

import pytest
import tools
from tools import CallContext, build_tool_schemas

CATALOG = Path(__file__).resolve().parents[3] / "backend" / "src" / "models" / "toolCatalog.js"


def offered() -> list[str]:
    """The tool names the Studio lets a customer switch on."""
    source = CATALOG.read_text(encoding="utf-8")
    listed = re.search(r"KNOWN_TOOLS\s*=\s*\[(.*?)\]", source, re.S).group(1)
    return [name for name in re.findall(r'"([a-z_]+)"', listed)]


def test_the_studio_offers_no_tool_the_call_does_not_have():
    assert sorted(offered()) == sorted(tools.REGISTRY)


def with_everything() -> CallContext:
    """A call set up the way the Studio sets one up, so no tool is left out for want of a field."""
    call = CallContext(call_id="c1")
    call.capture_fields = [{"key": "pay_date", "label": "Payment date", "kind": "date",
                            "ask": "When will you pay?", "choices": [], "required": True}]
    return call


def test_every_offered_tool_is_handed_to_the_model_when_it_is_switched_on():
    schemas = build_tool_schemas(with_everything(), offered(), 8.0, strict=True)
    assert sorted(s.name for s in schemas) == sorted(offered())
    for schema in schemas:
        assert schema.description.strip(), schema.name
        assert isinstance(schema.properties, dict)


def test_a_tool_whose_fields_were_never_set_up_is_not_offered_at_all():
    """Better not offered than offered and useless: save_answer needs questions to save."""
    names = [s.name for s in build_tool_schemas(CallContext(call_id="c1"), offered(), 8.0,
                                                strict=True)]
    assert "save_answer" not in names and "end_call" in names


def test_a_tool_the_agent_did_not_switch_on_is_never_offered():
    call = CallContext(call_id="c1")
    offered_now = [s.name for s in build_tool_schemas(call, ["end_call"], 8.0, strict=True)]
    assert offered_now == ["end_call"]


def test_a_tool_this_build_does_not_have_is_dropped_not_offered_and_not_fatal():
    call = CallContext(call_id="c1")
    names = [s.name for s in build_tool_schemas(call, ["end_call", "check_policy"], 8.0,
                                                strict=False)]
    assert names == ["end_call"]


class FakeParams:
    """What Pipecat hands a tool's handler when the model calls it."""

    def __init__(self, arguments):
        self.arguments = arguments
        self.result = None

    async def result_callback(self, result, properties=None):
        self.result = result


@pytest.mark.parametrize("name", sorted(tools.REGISTRY))
async def test_a_tool_with_nothing_wired_up_behind_it_answers_instead_of_breaking(name):
    """On a call with no Studio, no contacts and no calendar, every tool still answers the
    model with something it can say. A tool that raised would lose the caller's turn."""
    call = with_everything()
    schema = next(s for s in build_tool_schemas(call, [name], 8.0, strict=True)
                  if s.name == name)
    params = FakeParams({key: "x" for key in (schema.required or [])})
    await schema.handler(params)
    assert isinstance(params.result, dict), name
    assert json.dumps(params.result)  # it has to survive being written to the transcript
