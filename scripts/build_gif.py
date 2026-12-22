from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path("docs/assets")
shots = root / "screenshots"

sequence = [
    ("01-dashboard.png", 1400),
    ("02-architecture.png", 1600),
    ("03-architecture-inspector.png", 1600),
    ("04-dependencies.png", 1500),
    ("05-file-explorer.png", 1400),
    ("06-api-explorer.png", 1400),
    ("08-insights.png", 1400),
    ("09-export-center.png", 1500),
]

frames = []
durations = []
target_size = (1040, 650)

for name, ms in sequence:
    path = shots / name
    if not path.exists():
        continue
    im = Image.open(path).convert("RGB").resize(target_size, Image.Resampling.LANCZOS)
    frames.append(im.quantize(colors=160, method=Image.Quantize.MEDIANCUT))
    durations.append(ms)

if frames:
    out_gif = root / "demo.gif"
    frames[0].save(
        out_gif,
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        optimize=True,
    )
    print(f"Created {out_gif} ({out_gif.stat().st_size // 1024} KB, {len(frames)} frames)")

# Also create 1280x640 GitHub Social Preview from banner.jpg
banner_path = root / "banner.jpg"
if banner_path.exists():
    b = Image.open(banner_path).convert("RGB")
    bw, bh = b.size
    target_ratio = 1280 / 640
    src_ratio = bw / bh
    if src_ratio < target_ratio:
        new_h = int(bw / target_ratio)
        top = max(0, (bh - new_h) // 2)
        b = b.crop((0, top, bw, top + new_h))
    else:
        new_w = int(bh * target_ratio)
        left = max(0, (bw - new_w) // 2)
        b = b.crop((left, 0, left + new_w))
    social = b.resize((1280, 640), Image.Resampling.LANCZOS)
    social.save(root / "social-preview.png", optimize=True)
    print("Created docs/assets/social-preview.png (1280x640)")
