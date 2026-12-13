"""Say one sample with Koyal (or the current voice, to compare) and save a WAV.

Billed per character, so it only prints the count and the cost unless --yes is given.

    python scripts/koyal_sample.py                      # count and cost, sends nothing
    python scripts/koyal_sample.py --yes                # recordings/sample-plivo.wav
    python scripts/koyal_sample.py --yes --provider smallest
"""

import argparse
import asyncio
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "apps" / "voice"))

from dotenv import load_dotenv  # noqa: E402

SAMPLE = ("नमस्ते, मैं KahoAI से बोल रही हूँ। आपका प्लान ₹4,999 प्रति महीना है। "
          "Kya main aapka demo kal shaam 5 baje schedule kar doon?")
RUPEES_PER_1000 = 0.65  # the owner's figure; Plivo's docs publish no price


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--yes", action="store_true", help="send it (billed)")
    parser.add_argument("--provider", choices=("plivo", "smallest"), default="plivo")
    parser.add_argument("--text", default=SAMPLE)
    args = parser.parse_args()
    cost = len(args.text) * RUPEES_PER_1000 / 1000
    print(f"{len(args.text)} characters; about Rs {cost:.2f} at Koyal's rate")
    if not args.yes:
        print("Nothing sent. Add --yes to synthesise.")
        return

    import main as agent
    import notice_audio

    load_dotenv(ROOT / ".env")
    agent.ensure_ca_bundle()
    audio = await notice_audio.synthesise(args.text, agent.build_tts(args.provider), 8000)
    if audio is None:
        sys.exit("No audio came back; see the log above.")
    out = ROOT / "recordings" / f"sample-{args.provider}.wav"
    out.parent.mkdir(exist_ok=True)
    with wave.open(str(out), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(notice_audio.PHONE_RATE)
        f.writeframes(audio.pcm_8k)
    print(f"Saved {out} ({audio.duration_secs:.1f}s)")


if __name__ == "__main__":
    asyncio.run(main())
