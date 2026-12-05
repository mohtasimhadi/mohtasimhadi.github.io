"""Generate 1200x630 link-preview cards for project pages, blog posts and main pages.

usage: python3 .github/scripts/og_cards.py <font_dir>
  <font_dir> needs bricolage-800.ttf, inter-400.ttf, inter-600.ttf, mono-600.ttf
  (Bricolage Grotesque, Inter and JetBrains Mono as static TTFs from Google Fonts).
Writes assets/img/og/<kind>-<slug>.jpg. Pages point to them with `image:` in their front matter
(posts keep their in-page picture in `cover:`). Re-run after adding a project, post or page.
"""
import os, re, sys, glob
import yaml
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FD = sys.argv[1]
W, H = 1200, 630
OUT = "assets/img/og"
os.makedirs(OUT, exist_ok=True)
BG, INK, MUTED, ACCENT, AMBER = (18, 15, 13), (243, 236, 232), (170, 158, 150), (240, 138, 93), (232, 196, 150)


def font(name, size):
    return ImageFont.truetype(os.path.join(FD, name), size)


def front(path):
    s = open(path, encoding="utf-8").read()
    m = re.match(r"---\n(.*?)\n---", s, re.S)
    return yaml.safe_load(m.group(1)) if m else {}


def wrap(draw, text, fnt, width, max_lines):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=fnt) <= width:
            cur = t
        else:
            lines.append(cur); cur = w
    lines.append(cur)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        while draw.textlength(lines[-1] + "…", font=fnt) > width and " " in lines[-1]:
            lines[-1] = lines[-1].rsplit(" ", 1)[0]
        lines[-1] += "…"
    return lines


def card(out, eyebrow, title, sub, url, image=None, contain=False):
    im = Image.new("RGB", (W, H), BG)
    # glow + dot grid
    glow = Image.new("RGB", (W, H), BG); gd = ImageDraw.Draw(glow)
    gd.ellipse((W - 520, -320, W + 260, 380), fill=(96, 44, 24)); gd.ellipse((-300, H - 160, 260, H + 300), fill=(40, 34, 22))
    im = Image.blend(im, glow.filter(ImageFilter.GaussianBlur(120)), 0.9)
    d = ImageDraw.Draw(im)
    for x in range(24, W, 28):
        for y in range(24, H, 28):
            d.point((x, y), fill=(46, 38, 34))
    pad, text_w = 72, W - 144
    if image and os.path.exists(image.lstrip("/")):
        pw, ph = 380, 440
        px, py = W - pad - pw, (H - ph) // 2 + 10
        src = Image.open(image.lstrip("/"))
        if src.mode in ("RGBA", "LA", "P"):
            src = src.convert("RGBA"); base = Image.new("RGB", src.size, (70, 34, 20)); base.paste(src, mask=src.split()[3]); src = base
        src = src.convert("RGB")
        panel = Image.new("RGB", (pw, ph), (255, 255, 255) if contain else BG)
        if contain:
            src.thumbnail((pw - 28, ph - 28)); panel.paste(src, ((pw - src.width) // 2, (ph - src.height) // 2))
        else:
            r = max(pw / src.width, ph / src.height); src = src.resize((int(src.width * r) + 1, int(src.height * r) + 1))
            panel.paste(src, ((pw - src.width) // 2, 0))
        mask = Image.new("L", (pw, ph), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw - 1, ph - 1), 22, fill=255)
        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(shadow).rounded_rectangle((px + 10, py + 16, px + pw + 10, py + ph + 16), 22, fill=(0, 0, 0, 150))
        im.paste(Image.new("RGB", (W, H), (0, 0, 0)), (0, 0), shadow.split()[3].filter(ImageFilter.GaussianBlur(14)).point(lambda v: v * 0.6))
        im.paste(panel, (px, py), mask)
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((px, py, px + pw - 1, py + ph - 1), 22, outline=(76, 60, 52), width=2)
        text_w = px - pad - 48
    # brand
    d.rounded_rectangle((pad, 62, pad + 22, 84), 6, fill=ACCENT)
    d.text((pad + 36, 60), "Mohtasim Hadi Rafi", font=font("inter-600.ttf", 26), fill=INK)
    # eyebrow
    ef = font("mono-600.ttf", 21)
    d.text((pad, 150), eyebrow.upper(), font=ef, fill=ACCENT)
    # title (auto-size)
    for size in (68, 60, 54, 48, 42):
        tf = font("bricolage-800.ttf", size)
        lines = wrap(d, title, tf, text_w, 3)
        if len(lines) <= 3 and not lines[-1].endswith("…"):
            break
    y = 190
    for ln in lines:
        d.text((pad, y), ln, font=tf, fill=INK); y += int(size * 1.08)
    if sub:
        sf = font("inter-400.ttf", 26)
        y += 18
        for ln in wrap(d, sub, sf, text_w, 3 if len(lines) < 3 else 2):
            d.text((pad, y), ln, font=sf, fill=MUTED); y += 36
    d.text((pad, H - 78), url, font=font("mono-600.ttf", 20), fill=AMBER)
    im.save(out, quality=86, optimize=True, progressive=True)
    print("wrote", out)


site = "mohtasimhadi.github.io"
cards = {c["name"]: dict(c, short=t.get("short", t["theme"])) for t in yaml.safe_load(open("_data/projects.yml")) for c in t["projects"]}

for path in sorted(glob.glob("_projects/*.md")):
    fm, slug = front(path), os.path.basename(path)[:-3]
    c = cards.get(fm.get("project"), {})
    card(f"{OUT}/project-{slug}.jpg", "Research · " + c.get("short", ""), fm["title"], fm.get("lede", ""),
         f"{site}/research/{slug}/", c.get("image"), c.get("image_fit") == "contain")

for path in sorted(glob.glob("_posts/*.md")):
    fm = front(path); base = os.path.basename(path)[:-3]; slug = re.sub(r"^\d{4}-\d\d-\d\d-", "", base)
    tags = fm.get("tags") or []
    card(f"{OUT}/post-{slug}.jpg", "Blog" + (" · " + tags[0] if tags else ""), fm["title"], fm.get("description", ""),
         f"{site}/blog/{base[:4]}/{slug}/", fm.get("cover"), True)

pages = [
    ("about", "About", "About me", "Researcher by day, translator by night, and almost always planning the next trip. 12 countries so far.", "/assets/img/profile.webp"),
    ("research", "Research", "Machine vision, physical AI and explainable AI", "Ten projects, each with a live sketch: plant tracking, 3D phenotyping, hyperspectral disease sensing, robotics and more.", None),
    ("software", "Software", "Code and products", "Research software, smaller tools, and the products I worked on at Intelligent Machines.", None),
    ("publications", "Publications", "Papers and presentations", "Journal articles, conference papers and work in progress, with citations and one-line summaries.", None),
    ("blog", "Blog", "Paper reviews and notes", "Reviews of papers in explainable AI and computer vision, and notes from the lab.", None),
    ("news", "News", "News and press", "Papers, awards, talks and milestones, plus stories about our work.", None),
    ("cv", "Curriculum vitae", "CV", "Education, experience, publications, talks, fellowships and awards.", "/assets/img/profile.webp"),
    ("writing", "Writing", "Books in Bangla", "My own fiction and seven books I have translated, from Seven Years in Tibet to the Dresden Files.", "/assets/img/books/cp.webp"),
    ("now", "Now", "What I'm doing now", "Research, building and writing these days.", None),
]
for slug, eyebrow, title, sub, img in pages:
    card(f"{OUT}/page-{slug}.jpg", eyebrow, title, sub, f"{site}/{slug}/", img, slug == "writing")
