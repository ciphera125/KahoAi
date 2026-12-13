"""How a word is spoken, set per deployment, enforced between the model and the voice."""

import main
import pronunciation
import pytest


def test_rules_are_read_from_plain_text():
    assert pronunciation.rules_from_text("Kaho = Kaahoe; EMI=E. M. I.") == {
        "Kaho": "Kaahoe", "EMI": "E. M. I."}


@pytest.mark.parametrize("raw", ["", None, "   ", "no equals sign", "=nothing", "word="])
def test_nothing_usable_makes_no_rules(raw):
    assert pronunciation.rules_from_text(raw) == {}


async def test_it_respells_whole_words_only_whatever_the_case():
    f = pronunciation.PronunciationFilter({"Kaho": "Kaahoe"})
    assert await f.filter("kaho and KAHO, but not Kahoot") == "Kaahoe and Kaahoe, but not Kahoot"


async def test_the_longest_rule_wins_so_one_rule_cannot_eat_another():
    f = pronunciation.PronunciationFilter({"EMI": "E M I", "EMI due": "ee em eye due"})
    assert await f.filter("your EMI due today") == "your ee em eye due today"


async def test_devanagari_words_can_be_respelled_too():
    f = pronunciation.PronunciationFilter({"कहो": "काहो"})
    assert await f.filter("कहो एआई") == "काहो एआई"


def test_the_voice_gets_the_rules_when_the_deployment_sets_them(monkeypatch):
    monkeypatch.setenv("PRONUNCIATIONS", "Kaho=Kaahoe")
    assert any(isinstance(f, pronunciation.PronunciationFilter) for f in main.speech_text_filters())


def test_and_no_filter_at_all_when_it_does_not(monkeypatch):
    monkeypatch.delenv("PRONUNCIATIONS", raising=False)
    assert not any(isinstance(f, pronunciation.PronunciationFilter)
                   for f in main.speech_text_filters())


# A deployment's settings are text someone typed, and they end up inside a regular
# expression and a replacement. Neither may be read as code.
async def test_a_rule_full_of_regex_characters_is_taken_literally():
    f = pronunciation.PronunciationFilter({"a.c": "safe", "boom": r"\1 $0 \g<0>"})
    assert await f.filter("abc a.c boom") == r"abc safe \1 $0 \g<0>"


def test_a_runaway_settings_value_cannot_fill_memory():
    rules = pronunciation.rules_from_text(";".join(f"w{i}=x{i}" for i in range(5000)))
    assert len(rules) == pronunciation.MAX_RULES
    assert pronunciation.rules_from_text("w" * 5000 + "=x") == {}
