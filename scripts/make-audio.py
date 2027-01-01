#!/usr/bin/env python3
"""Generate audio/*.mp3 for every German string the app plays.

pip install piper-tts lameenc
python -m piper.download_voices de_DE-thorsten-medium --data-dir /tmp/voices
python scripts/make-audio.py /tmp/voices/de_DE-thorsten-medium.onnx
"""
import hashlib, json, pathlib, sys
import lameenc
from piper import PiperVoice

root = pathlib.Path(__file__).resolve().parent.parent
texts = set()

def walk(node):
    if isinstance(node, dict):
        for key, value in node.items():
            if key in ("de", "reply", "opening") and isinstance(value, str):
                texts.add(value)
            elif key == "answers" and value:
                texts.add(value[0])
            walk(value)
    elif isinstance(node, list):
        for value in node:
            walk(value)

walk(json.loads((root / "content/week1.json").read_text(encoding="utf-8")))
texts = sorted(t for t in texts if t.strip() and "{name}" not in t)

voice = PiperVoice.load(sys.argv[1])
out = root / "audio"
out.mkdir(exist_ok=True)
index = {}
for text in texts:
    name = hashlib.sha1(text.encode()).hexdigest()[:16] + ".mp3"
    index[text] = name
    if (out / name).exists():
        continue
    chunks = list(voice.synthesize(text))
    enc = lameenc.Encoder()
    enc.set_bit_rate(40)
    enc.set_in_sample_rate(chunks[0].sample_rate)
    enc.set_channels(1)
    enc.set_quality(2)
    enc.silence()
    data = enc.encode(b"".join(c.audio_int16_bytes for c in chunks)) + enc.flush()
    (out / name).write_bytes(data)

for stale in set(p.name for p in out.glob("*.mp3")) - set(index.values()):
    (out / stale).unlink()
(out / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
print(len(index), "texts")
