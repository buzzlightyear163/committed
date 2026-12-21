# COMMITTED pfp options: glossy ceramic marks, rendered in code (no image AI).
# Each mark is drawn as an antialiased mask with cairo, then lit as a 2.5D bevelled ceramic surface.
import math, sys
import numpy as np, cv2, cairocffi as cairo

S = 2000                     # working size, saved at 1000
OUT = sys.argv[1] if len(sys.argv) > 1 else "."

def mask(draw):
    surf = cairo.ImageSurface(cairo.FORMAT_A8, S, S)
    c = cairo.Context(surf); c.set_antialias(cairo.ANTIALIAS_BEST); c.set_source_rgba(0, 0, 0, 1)
    draw(c)
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(S, surf.get_stride())[:, :S]
    return a.astype(np.float32) / 255.0

def rrect(c, x, y, w, h, r):
    c.new_sub_path(); c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2); c.close_path()

def hexc(h): h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0

def ceramic(m, base, bevel=70, gloss=1.0, emissive=0.0, ambient=0.34):
    """Light one mask as a glossy ceramic piece. Returns (rgb, alpha)."""
    d = cv2.distanceTransform((m > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    t = np.clip(d / bevel, 0, 1)
    h = np.sqrt(1 - (1 - t) ** 2) * bevel * 0.9           # rounded edge profile, flat top
    h = cv2.GaussianBlur(h, (0, 0), 3.0)
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8
    n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array([-0.45, -0.62, 0.64]); L /= np.linalg.norm(L)
    V = np.array([0, 0, 1.0]); Hh = (L + V) / np.linalg.norm(L + V)
    ndl = np.clip(n @ L, 0, 1); ndh = np.clip(n @ Hh, 0, 1); ndv = np.clip(n[..., 2], 0, 1)
    # studio environment: reflection vector's y picks a soft box (bright top) and a dark floor
    ry = 2 * n[..., 2] * n[..., 1]
    env = np.clip(0.55 - ry * 0.9, 0, 1) ** 1.6
    fres = 0.04 + 0.96 * (1 - ndv) ** 5
    col = base[None, None] * (ambient + (1.06 - ambient) * ndl[..., None])
    col = col + (env * (0.10 + fres * 0.9))[..., None] * 0.55 * gloss
    spec = (ndh ** 180) * 1.15 + (ndh ** 26) * 0.18
    col = col + spec[..., None] * gloss
    # soft highlight band across the top face (ceramic sheen)
    yy = np.linspace(0, 1, S, dtype=np.float32)[:, None]
    col = col + (np.clip(1 - np.abs(yy - 0.3) * 4, 0, 1) * 0.05 * t)[..., None]
    if emissive: col = col + base[None, None] * emissive
    return np.clip(col, 0, 1), m

def shadow(m, dx=34, dy=48, blur=46, strength=0.55):
    sh = cv2.GaussianBlur(np.roll(np.roll(m, dy, 0), dx, 1), (0, 0), blur)
    contact = cv2.GaussianBlur(np.roll(np.roll(m, 8, 0), 6, 1), (0, 0), 9)
    return np.clip(sh * strength + contact * 0.35, 0, 1)

def glow(m, color, blur=120, strength=0.6):
    g = cv2.GaussianBlur(cv2.resize(m, (S // 4, S // 4), interpolation=cv2.INTER_AREA), (0, 0), blur / 4)
    g = cv2.resize(g, (S, S), interpolation=cv2.INTER_LINEAR)
    return g[..., None] * color[None, None] * strength

def background(top, bottom, vignette=0.25, dots=None):
    yy = np.linspace(0, 1, S, dtype=np.float32)[:, None, None]
    bg = hexc(top)[None, None] * (1 - yy) + hexc(bottom)[None, None] * yy
    bg = np.repeat(bg, S, axis=1)
    xx, yv = np.meshgrid(np.linspace(-1, 1, S), np.linspace(-1, 1, S))
    v = 1 - vignette * np.clip(xx ** 2 + yv ** 2 - 0.2, 0, 1)
    bg = bg * v[..., None]
    if dots:
        g = np.zeros((S, S), np.float32); g[14::28, 14::28] = 1
        g = cv2.GaussianBlur(g, (0, 0), 1.4) * 9
        bg = bg * (1 - np.clip(g, 0, 1)[..., None] * dots)
    return bg.astype(np.float32)

def comp(bg, pieces, shadow_color=(0, 0, 0), shadow_strength=0.55, extra=None):
    out = bg.copy()
    allm = np.clip(sum(p[1] for p in pieces), 0, 1)
    sh = shadow(allm, strength=shadow_strength)
    out = out * (1 - sh[..., None]) + np.array(shadow_color, np.float32)[None, None] * sh[..., None]
    if extra is not None: out = np.clip(out + extra, 0, 1)
    for rgb, m in pieces: out = out * (1 - m[..., None]) + rgb * m[..., None]
    return out

def save(img, name):
    im = (np.clip(img, 0, 1) * 255).astype(np.uint8)[..., ::-1]
    im = cv2.resize(im, (1000, 1000), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"{OUT}/{name}.png", im)

# ---------- A: the commit graph, lighting up toward the top right ----------
LEVELS = [[1, 2, 3, 4],
          [1, 1, 3, 4],
          [0, 1, 2, 3],
          [0, 0, 1, 2]]
GREENS = ["#1b2420", "#1f6b3c", "#2f9e4f", "#4ccd72", "#8ff5b0"]
def option_a():
    bg = background("#0d120f", "#060807", vignette=0.35)
    cell, gap = 262, 56; tot = 4 * cell + 3 * gap; x0 = (S - tot) // 2 - 16; y0 = (S - tot) // 2 - 24
    pieces, bright = [], np.zeros((S, S), np.float32)
    for r in range(4):
        for col in range(4):
            L = LEVELS[r][col]
            m = mask(lambda c, r=r, col=col: (rrect(c, x0 + col * (cell + gap), y0 + r * (cell + gap), cell, cell, 46), c.fill()))
            pieces.append(ceramic(m, hexc(GREENS[L]), bevel=40, gloss=0.9 if L else 0.6, emissive=0.10 if L == 4 else 0))
            if L >= 3: bright += m * (1 if L == 4 else 0.45)
    extra = glow(bright, hexc("#45e07f"), blur=170, strength=0.42)
    save(comp(bg, pieces, shadow_strength=0.7, extra=extra), "pfp-a")

# ---------- B: a commit node with a check, white ceramic on bright green ----------
def option_b():
    bg = background("#2fbf62", "#168a43", vignette=0.22)
    cx, cy = S / 2 - 10, S / 2 - 20
    def node(c):
        c.set_line_width(160); c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.move_to(300, cy); c.line_to(cx - 470, cy); c.stroke()
        c.move_to(cx + 470, cy); c.line_to(S - 300, cy); c.stroke()
        c.arc(cx, cy, 430, 0, 2 * math.pi); c.new_sub_path(); c.arc_negative(cx, cy, 285, 2 * math.pi, 0); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); c.fill()
    def check(c):
        c.set_line_width(124); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
        c.move_to(cx - 120, cy + 8); c.line_to(cx - 28, cy + 100); c.line_to(cx + 140, cy - 90); c.stroke()
    pieces = [ceramic(mask(node), hexc("#ffffff"), bevel=34, ambient=0.62), ceramic(mask(check), hexc("#ffffff"), bevel=30, ambient=0.62)]
    save(comp(bg, pieces, shadow_color=(0.02, 0.22, 0.09), shadow_strength=0.6), "pfp-b")

# ---------- C: an A whose crossbar is a commit line with a node, green ceramic on paper ----------
def option_c():
    bg = background("#f4ecdf", "#e6dccb", vignette=0.12, dots=0.10)
    cx = S / 2; top, bot = 540, 1580
    def letter(c):
        c.set_line_width(215); c.set_line_join(cairo.LINE_JOIN_MITER); c.set_line_cap(cairo.LINE_CAP_BUTT)
        c.move_to(cx - 430, bot); c.line_to(cx, top); c.line_to(cx + 430, bot); c.stroke()
    def bar(c):
        y = 1200
        c.set_line_width(96); c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.move_to(380, y); c.line_to(cx - 190, y); c.stroke(); c.move_to(cx + 190, y); c.line_to(S - 380, y); c.stroke()
        c.arc(cx, y, 185, 0, 2 * math.pi); c.new_sub_path(); c.arc_negative(cx, y, 92, 2 * math.pi, 0); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); c.fill()
    la, ba = mask(letter), mask(bar)
    la = np.clip(la - cv2.dilate((ba > 0.5).astype(np.uint8), np.ones((41, 41), np.uint8)).astype(np.float32), 0, 1)  # cut the A where the bar crosses
    pieces = [ceramic(la, hexc("#2b2a26"), bevel=80, gloss=0.85), ceramic(ba, hexc("#2f9e4f"), bevel=58, emissive=0.04)]
    save(comp(bg, pieces, shadow_color=(0.47, 0.41, 0.31), shadow_strength=0.45), "pfp-c")

option_a(); option_b(); option_c()
print("ok")
