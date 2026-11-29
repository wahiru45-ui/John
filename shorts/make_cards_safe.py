"""Shorts cards that keep text out of the areas YouTube covers with its own buttons.

Unsafe on a 1080x1920 frame:
  - top 0..300     : Shorts header, 구독/라이브/트렌드 chips
  - bottom 1330..  : channel name, title, 동영상 공유 bar
  - right x>900 from y 950 : 좋아요/댓글/저장/공유 column
So all text sits between y 310 and 600 (above the photo) or inside the photo area,
centred and narrower than 860 px.
"""
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from make_cards import BLACK, BOLD, RED, W, H, font

SAFE_W = 860


def centered(d, y, text, fnt, fill, stroke=0, stroke_fill=None, max_w=SAFE_W):
    size = fnt.size
    while d.textlength(text, font=fnt) > max_w and size > 30:
        size -= 4
        fnt = font(fnt.path, size)
    w = d.textlength(text, font=fnt)
    d.text(((W - w) / 2, y), text, font=fnt, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)


def background(im):
    bg = ImageOps.fit(im, (W, H)).filter(ImageFilter.GaussianBlur(40))
    return Image.blend(bg, Image.new("RGB", (W, H), (0, 0, 0)), 0.5)


def photo_card(src, tag, title, sub, out, crop=None):
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    if crop:
        im = im.crop(crop)
    bg = background(im)
    ph = ImageOps.fit(im, (940, 700))  # photo box: y 620..1320, clear of the bottom UI
    bg.paste(ph, ((W - 940) // 2, 620))
    d = ImageDraw.Draw(bg)
    tf = font(BOLD, 42)
    tw = d.textlength(tag, font=tf)
    d.rounded_rectangle(((W - tw) / 2 - 34, 320, (W + tw) / 2 + 34, 394), 37, fill=RED)
    centered(d, 327, tag, tf, "white")
    centered(d, 420, title, font(BLACK, 78), "white", 7, "black")
    centered(d, 530, sub, font(BOLD, 48), (255, 222, 90), 5, "black")
    bg.save(out)


def text_card(lines, out, bg_src=None):
    """lines: list of (text, font_path, size, colour, gap_after)."""
    if bg_src:
        bg = background(ImageOps.exif_transpose(Image.open(bg_src)).convert("RGB"))
        dark = True
    else:
        bg = Image.new("RGB", (W, H), (250, 246, 238))
        dark = False
    d = ImageDraw.Draw(bg)
    y = 360
    for text, path, size, colour, gap in lines:
        stroke = 6 if dark else 0
        centered(d, y, text, font(path, size), colour, stroke, "black")
        y += size + gap
    bg.save(out)
    return bg


def end_card(title, sub, out, logo="/home/claude/shorts/logo.png"):
    bg = Image.new("RGB", (W, H), (250, 246, 238))
    d = ImageDraw.Draw(bg)
    centered(d, 330, title, font(BLACK, 76), (60, 40, 30))
    centered(d, 440, sub, font(BOLD, 50), RED)
    lg = Image.open(logo).convert("RGB").resize((460, 460))
    bg.paste(lg, ((W - 460) // 2, 560))
    centered(d, 1060, "맛있는밥집 쌍촌본점", font(BLACK, 70), (60, 40, 30))
    centered(d, 1160, "광주 서구 쌍촌동 1325", font(BOLD, 44), (110, 100, 90))
    bg.save(out)
