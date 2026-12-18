"""Paste each coin's real logo onto its brainrot's blank medallion (placements from art/logo/README.md),
write art/logo-composited/, and rebuild the QA contact sheets qa/logo-sheet-1..4.jpg."""
import os, re, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = []
for line in open(os.path.join(ROOT, 'art/logo/README.md')):
    m = re.match(r'\|\s*(\d+)\s*\|\s*\[([^\]]+)\]\(([^)]+)\)\s*\|\s*([A-Z0-9]+)\s*\|.*\(([\d.]+),\s*([\d.]+)\)\s*·\s*([\d.]+)', line)
    if m:
        rows.append(dict(n=int(m[1]), name=m[2], file=m[3], coin=m[4], x=float(m[5]), y=float(m[6]), r=float(m[7])))
assert len(rows) == 64, f'expected 64 placements, found {len(rows)}'
out = os.path.join(ROOT, 'art/logo-composited')
os.makedirs(out, exist_ok=True)
keep = set()
for r in rows:
    src = os.path.join(ROOT, 'art/logo', r['file'])
    logo_path = os.path.join(ROOT, 'assets/logos', r['coin'].lower() + '.png')
    if not os.path.exists(src): sys.exit(f'missing portrait {src}')
    if not os.path.exists(logo_path): sys.exit(f'missing logo {logo_path}')
    im = Image.open(src).convert('RGBA')
    S = im.size[0]
    d = max(4, round(2 * r['r'] * S))
    logo = Image.open(logo_path).convert('RGBA')
    # square-crop to the logo's centre, then fit the disc
    w, h = logo.size; s = min(w, h)
    logo = logo.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((d, d), Image.LANCZOS)
    mask = Image.new('L', (d * 4, d * 4), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, d * 4 - 1, d * 4 - 1], fill=255)
    mask = mask.resize((d, d), Image.LANCZOS)
    alpha = Image.composite(logo.getchannel('A'), Image.new('L', (d, d), 0), mask)
    # The transparent glyphs need the same contrast backing as the playfield atlas.
    # In particular a yellow ZEC glyph disappears on yellow enamel.
    if r['coin'] in ('ZEC', 'SUI', 'UNI', 'ONDO', 'LTC', 'XAG'):
        face = Image.new('RGBA', (d, d), (29, 26, 50, 255) if r['coin'] in ('ZEC', 'LTC', 'XAG') else (255, 255, 255, 255))
        face.alpha_composite(logo)
        logo, alpha = face, mask
    logo.putalpha(alpha)
    im.alpha_composite(logo, (round(r['x'] * S - d / 2), round(r['y'] * S - d / 2)))
    im.save(os.path.join(out, r['file']))
    keep.add(r['file'])
for f in os.listdir(out):
    if f.endswith('.png') and f not in keep:
        os.remove(os.path.join(out, f))
# contact sheets, 16 per sheet (4x4), name + coin under each
os.makedirs(os.path.join(ROOT, 'qa'), exist_ok=True)
T = 300
try:
    font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 15)
except OSError:
    font = ImageFont.load_default()
for k in range(4):
    sheet = Image.new('RGB', (T * 4, (T + 44) * 4), (22, 20, 30))
    dr = ImageDraw.Draw(sheet)
    for j, r in enumerate(rows[k * 16:(k + 1) * 16]):
        im = Image.open(os.path.join(out, r['file'])).convert('RGBA').resize((T, T), Image.LANCZOS)
        x, y = (j % 4) * T, (j // 4) * (T + 44)
        sheet.paste(im, (x, y), im)
        dr.text((x + 8, y + T + 4), f"{r['n']:02d} {r['name']}", fill=(240, 236, 255), font=font)
        dr.text((x + 8, y + T + 23), r['coin'], fill=(255, 200, 80), font=font)
    sheet.save(os.path.join(ROOT, f'qa/logo-sheet-{k + 1}.jpg'), quality=86)
print('composited', len(rows), 'portraits; sheets qa/logo-sheet-1..4.jpg')
