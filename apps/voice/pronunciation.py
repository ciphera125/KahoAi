"""How a word is spoken, decided by the deployment and enforced between the model and the voice.

The prompt cannot fix a mispronunciation: the model writes the right word and the voice still says
it its own way ("Kaho" came back as "Kahoo" and "Cahu"). `PRONUNCIATIONS` respells those words on
their way to the voice, the same place `BrandNameFilter` works, so every voice gets the same
treatment and nothing reaches the caller unrespelled.
"""

import os
import re

from pipecat.utils.text.base_text_filter import BaseTextFilter

MAX_RULES = 100
MAX_LENGTH = 80


def rules_from_text(raw: str | None) -> dict[str, str]:
    """`word=how to say it`, separated by `;` or newlines. Anything unusable is skipped, because
    one typo in a deployment's settings must not take the voice down."""
    rules: dict[str, str] = {}
    for part in re.split(r"[;\n]", raw or ""):
        word, sep, spoken = part.partition("=")
        word, spoken = word.strip(), spoken.strip()
        if not sep or not word or not spoken:
            continue
        if len(word) > MAX_LENGTH or len(spoken) > MAX_LENGTH:
            continue
        rules[word] = spoken
        if len(rules) >= MAX_RULES:
            break
    return rules


class PronunciationFilter(BaseTextFilter):
    """Respell the words the deployment listed, whole words only, whatever the case.

    The longest rule is tried first, so "EMI due" is not half-eaten by a rule for "EMI".
    """

    def __init__(self, rules: dict[str, str]):
        self._spoken = {word.casefold(): say_as for word, say_as in rules.items()}
        longest_first = sorted(rules, key=len, reverse=True)
        # Not \b: a Devanagari vowel sign is not a word character to `re`, so \b lands in the
        # middle of "कहो" and the word never matches. These say "not joined to another word".
        edge = r"[^\W\d_]|[\u0900-\u097F]"
        self._words = re.compile(
            rf"(?<!{edge})(?:" + "|".join(re.escape(w) for w in longest_first)
            + rf")(?!{edge})", re.IGNORECASE
        ) if longest_first else None

    async def filter(self, text: str) -> str:
        if self._words is None:
            return text
        return self._words.sub(lambda m: self._spoken[m.group(0).casefold()], text)

    async def handle_interruption(self):
        """Nothing is held between calls."""


def from_env() -> PronunciationFilter | None:
    """The deployment's PRONUNCIATIONS, or None when it set none."""
    rules = rules_from_text(os.getenv("PRONUNCIATIONS"))
    return PronunciationFilter(rules) if rules else None
