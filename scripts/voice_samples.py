"""Record the Studio's voice previews: one short line in each voice we offer.

The Studio plays these files, so the customer hears a voice before choosing it and nothing is
synthesised while they click. They are 8kHz, the same as a phone call, so what they hear is
what a caller hears. Billed per character, so it prints the count and the cost unless --yes.

    python scripts/voice_samples.py             # count and cost, sends nothing
    python scripts/voice_samples.py --yes       # writes frontend/public/voices/*.wav
"""

import argparse
import asyncio
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "apps" / "voice"))

from dotenv import load_dotenv  # noqa: E402

# Nothing in it says whether the speaker is a woman or a man, so one line fits every voice.
SAMPLE = "नमस्ते! KahoAI में आपका स्वागत है। क्या आप अभी बात कर सकते हैं?"
RUPEES_PER_1000 = 0.65  # the owner's figure; Plivo's docs publish no price
OUT = ROOT / "frontend" / "public" / "voices"


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--yes", action="store_true", help="send it (billed)")
    args = parser.parse_args()

    import koyal_tts

    total = len(SAMPLE) * len(koyal_tts.VOICES)
    print(f"{len(SAMPLE)} characters in {len(koyal_tts.VOICES)} voices = {total}; "
          f"about Rs {total * RUPEES_PER_1000 / 1000:.2f} at Koyal's rate")
    if not args.yes:
        print("Nothing sent. Add --yes to record them.")
        return

    import main as agent
    import notice_audio

    load_dotenv(ROOT / ".env")
    agent.ensure_ca_bundle()
    OUT.mkdir(parents=True, exist_ok=True)
    for name in koyal_tts.VOICES:
        audio = await notice_audio.synthesise(SAMPLE, agent.build_tts("plivo", voice=name), 8000)
        if audio is None:
            sys.exit(f"No audio came back for {name}; see the log above.")
        path = OUT / f"{name}.wav"
        with wave.open(str(path), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(notice_audio.PHONE_RATE)
            f.writeframes(audio.pcm_8k)
        print(f"{path.relative_to(ROOT)}  {audio.duration_secs:.1f}s  "
              f"{path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    asyncio.run(main())
