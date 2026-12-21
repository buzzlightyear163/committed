# COMMITTED pfp options in the site's own look (Terminal Paper): paper, ink, a little green, the long diagonal shadow.
# Rendered in code (no image AI). Usage: python3 pfp_paper.py <outdir>
import math, sys
import numpy as np, cv2, cairocffi as cairo
from PIL import Image, ImageDraw, ImageFont

S = 2000
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
FONT = "/root/.fonts/JBM-800.ttf"
PAPER, SHADOW, INK, GREEN, CARD = "#f0e7d8", "#dcd2bf", "#2b2a26", "#2f9e4f", "#f8f3ea"

def hexc(h): h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0

def mask(draw):
    surf = cairo.ImageSurface(cairo.FORMAT_A8, S, S)
    c = cairo.Context(surf); c.set_antialias(cairo.ANTIALIAS_BEST); c.set_source_rgba(0, 0, 0, 1)
    draw(c)
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(S, surf.get_stride())[:, :S]
    return a.astype(np.float32) / 255.0

def paper(dots=0.05):
    bg = np.ones((S, S, 3), np.float32) * hexc(PAPER)[None, None]
    g = np.zeros((S, S), np.float32); g[20::40, 20::40] = 1            # the site's faint dot grid
    g = np.clip(cv2.GaussianBlur(g, (0, 0), 2.2) * 30, 0, 1)
    return bg * (1 - g[..., None] * dots) + hexc(INK)[None, None] * g[..., None] * dots

def shift(a, d):
    o = np.zeros_like(a); o[d:, d:] = a[:-d, :-d]; return o

def longshadow(m, length=2600):
    s, step = m.copy(), 1
    while step < length: s = np.maximum(s, shift(s, step)); step *= 2
    return s

def ceramic(m, base, bevel=60, gloss=1.0, ambient=0.40):
    d = cv2.distanceTransform((m > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    t = np.clip(d / bevel, 0, 1)
    h = cv2.GaussianBlur(np.sqrt(1 - (1 - t) ** 2) * bevel * 0.9, (0, 0), 3.0)
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8
    n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array([-0.45, -0.62, 0.64]); L /= np.linalg.norm(L)
    Hh = (L + np.array([0, 0, 1.0])); Hh /= np.linalg.norm(Hh)
    ndl = np.clip(n @ L, 0, 1); ndh = np.clip(n @ Hh, 0, 1); ndv = np.clip(n[..., 2], 0, 1)
    env = np.clip(0.55 - 2 * n[..., 2] * n[..., 1] * 0.9, 0, 1) ** 1.6
    fres = 0.04 + 0.96 * (1 - ndv) ** 5
    col = base[None, None] * (ambient + (1.06 - ambient) * ndl[..., None])
    col = col + (env * (0.10 + fres * 0.9))[..., None] * 0.5 * gloss
    col = col + ((ndh ** 180) * 1.1 + (ndh ** 26) * 0.16)[..., None] * gloss
    yy = np.linspace(0, 1, S, dtype=np.float32)[:, None]
    col = col + (np.clip(1 - np.abs(yy - 0.3) * 4, 0, 1) * 0.05 * t)[..., None]
    return np.clip(col, 0, 1), m

def comp(pieces, contact=0.0):
    out = paper()
    allm = np.clip(sum(p[1] for p in pieces), 0, 1)
    sh = longshadow(allm)
    out = out * (1 - sh[..., None]) + hexc(SHADOW)[None, None] * sh[..., None]
    if contact:                                                       # a soft contact shade under ceramic pieces
        cs = cv2.GaussianBlur(shift(allm, 10), (0, 0), 14) * contact
        out = out * (1 - cs[..., None] * 0.5)
    for rgb, m in pieces: out = out * (1 - m[..., None]) + rgb * m[..., None]
    return out

def save(img, name):
    im = (np.clip(img, 0, 1) * 255).astype(np.uint8)[..., ::-1]
    cv2.imwrite(f"{OUT}/{name}.png", cv2.resize(im, (1000, 1000), interpolation=cv2.INTER_AREA))

CX, CY = S / 2 - 70, S / 2 - 70          # sit a little up-left so the long shadow has room
def node(c, r_out=420, r_in=280, line=150):
    c.set_line_width(line); c.set_line_cap(cairo.LINE_CAP_ROUND)
    ext = 0.5 * r_out
    c.move_to(CX - r_out - ext, CY); c.line_to(CX - r_out + 20, CY); c.stroke()
    c.move_to(CX + r_out - 20, CY); c.line_to(CX + r_out + ext, CY); c.stroke()
    c.arc(CX, CY, r_out, 0, 2 * math.pi); c.new_sub_path(); c.arc_negative(CX, CY, r_in, 2 * math.pi, 0)
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); c.fill()
def check(c, w=124, k=1.15):
    c.set_line_width(w); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.move_to(CX - 118 * k, CY + 6 * k); c.line_to(CX - 28 * k, CY + 96 * k); c.line_to(CX + 136 * k, CY - 88 * k); c.stroke()

# A: the commit node in glossy ink ceramic, a green check, the site's long shadow
def option_a():
    nd = lambda c: node(c, 530, 355, 190)
    ck = lambda c: check(c, 150, 1.45)
    save(comp([ceramic(mask(nd), hexc("#33312c"), bevel=48, gloss=0.9), ceramic(mask(ck), hexc(GREEN), bevel=40, gloss=1.0)], contact=0.6), "pfp-a")

# B: the same mark in the site's pixel language: flat ink and green squares, stepped long shadow
def option_b():
    N, cell = 40, S // 40
    cx, cy = 18, 18
    ink, grn = np.zeros((N, N)), np.zeros((N, N))
    def seg_d(px, py, ax, ay, bx, by):
        vx, vy = bx - ax, by - ay; t = max(0, min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)))
        return math.hypot(px - ax - t * vx, py - ay - t * vy)
    pts = [(-4.2, 0.2), (-1.4, 3.0), (4.4, -2.8)]                     # the check, as a 2-cell stroke
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - cx, y - cy)
            if 7.6 <= d <= 11.6: ink[y, x] = 1                     # the node, 4 cells thick
            if abs(y - cy) <= 1 and (3 <= x <= cx - 11 or cx + 11 <= x <= 33): ink[y, x] = 1   # the commit line, 3 cells thick
            if min(seg_d(x - cx, y - cy, *pts[i], *pts[i + 1]) for i in range(2)) <= 1.05: grn[y, x] = 1
    up = lambda m: cv2.resize(m.astype(np.float32), (S, S), interpolation=cv2.INTER_NEAREST)
    nm, km = up(ink), up(grn)
    gap = np.ones((S, S), np.float32)                                   # thin seams between squares, like the site's pixels
    for i in range(N): gap[i * cell:i * cell + 2, :] = 0.0; gap[:, i * cell:i * cell + 2] = 0.0
    out = paper(); sh = longshadow(np.clip(nm + km, 0, 1))
    out = out * (1 - sh[..., None]) + hexc(SHADOW)[None, None] * sh[..., None]
    for colr, m in ((hexc(INK), nm), (hexc(GREEN), km)):
        col = np.ones((S, S, 3), np.float32) * colr[None, None]
        mm = (m * gap)[..., None]; out = out * (1 - mm) + col * mm
        seam = (m * (1 - gap))[..., None]; out = out * (1 - seam) + (col * 0.82) * seam
    save(out, "pfp-b")

# C: the prompt. A heavy C in the site's font with a green block cursor
def option_c():
    def text(ch_draw):
        im = Image.new("L", (S, S), 0); d = ImageDraw.Draw(im); ch_draw(d)
        return np.asarray(im, np.float32) / 255.0
    f = ImageFont.truetype(FONT, 1500)
    bb = f.getbbox("C"); w, h = bb[2] - bb[0], bb[3] - bb[1]
    cw, ch, gp = int(w * 0.62), int(h * 0.15), 45                     # the terminal's underscore cursor
    x0 = S / 2 - (w + gp + cw) / 2 - bb[0] - 60; y0 = S / 2 - h / 2 - bb[1] - 60
    cm = text(lambda d: d.text((x0, y0), "C", font=f, fill=255))
    curm = mask(lambda c: (c.rectangle(x0 + bb[2] + gp, y0 + bb[3] - ch, cw, ch), c.fill()))
    save(comp([(np.ones((S, S, 3), np.float32) * hexc(INK)[None, None], cm),
               (np.ones((S, S, 3), np.float32) * hexc(GREEN)[None, None], curm)]), "pfp-c")

for f in (option_a, option_b, option_c): f()
print("ok")
