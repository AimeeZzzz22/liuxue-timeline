"""生成 app 图标：深绿底、一张带缺口的白色票、一条黄色路线。运行：python3 scripts/make_icons.py"""
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
BG, WHITE, YELLOW, INK = '#0B5C4F', '#FFFFFF', '#FFD166', '#0B5C4F'

def draw(size, pad):
    S = 1024
    im = Image.new('RGB', (S, S), BG)
    d = ImageDraw.Draw(im)
    x0, x1 = pad, S - pad
    w = x1 - x0
    h = int(w * 0.66)
    y0 = (S - h) // 2
    y1 = y0 + h
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(w * 0.09), fill=WHITE)
    split = y0 + int(h * 0.62)
    r = int(w * 0.055)
    for cx in (x0, x1):
        d.ellipse([cx - r, split - r, cx + r, split + r], fill=BG)
    dash = int(w * 0.035)
    x = x0 + r + dash
    while x < x1 - r - dash:
        d.line([x, split, x + dash, split], fill='#C9D4D0', width=max(4, int(w * 0.012)))
        x += dash * 2
    cy = y0 + int(h * 0.31)
    a, b = x0 + int(w * 0.17), x1 - int(w * 0.17)
    d.line([a, cy, b, cy], fill=INK, width=int(w * 0.03))
    rr = int(w * 0.065)
    d.ellipse([a - rr, cy - rr, a + rr, cy + rr], fill=INK)
    d.ellipse([b - rr, cy - rr, b + rr, cy + rr], fill=YELLOW, outline=INK, width=int(w * 0.025))
    by = y0 + int(h * 0.81)
    bh = int(h * 0.09)
    d.rounded_rectangle([a - rr, by - bh // 2, a - rr + int(w * 0.3), by + bh // 2], radius=bh // 2, fill=YELLOW)
    d.rounded_rectangle([b + rr - int(w * 0.2), by - bh // 2, b + rr, by + bh // 2], radius=bh // 2, fill='#D5DDDA')
    return im.resize((size, size), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
draw(512, 150).save(os.path.join(OUT, 'icon-512.png'))
draw(192, 150).save(os.path.join(OUT, 'icon-192.png'))
draw(180, 150).save(os.path.join(OUT, 'apple-touch-icon.png'))
draw(64, 150).save(os.path.join(OUT, 'favicon.png'))
draw(512, 230).save(os.path.join(OUT, 'icon-maskable-512.png'))
