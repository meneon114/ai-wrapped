# /// script
# requires-python = ">=3.11"
# dependencies = ["opencv-python-headless", "numpy"]
# ///
"""Generate grainy twin-sphere intro backgrounds for every AI chatbot theme.

Preserves the exact twin-sphere geometry, lighting falloff, corner halos, and film grain
from sec-a-boys-wrapped/scripts/make_intro_bg.py, tuned to each chatbot's signature palette.
"""
import os
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "intro")
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 720, 1284
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def hex_bgr(code: str) -> np.ndarray:
    h = code.lstrip("#")
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    return np.array([b, g, r], dtype=np.float32)


def halo(cx: float, cy: float, sigma: float, color: np.ndarray, k: float) -> np.ndarray:
    d2 = (xx - cx) ** 2 + (yy - cy) ** 2
    return np.exp(-d2 / (2 * sigma ** 2))[..., None] * color * k


def sphere(cx: float, cy: float, r: float, light: tuple[float, float], color: np.ndarray):
    dx, dy = (xx - cx) / r, (yy - cy) / r
    d = np.sqrt(dx ** 2 + dy ** 2)
    lit = np.clip((dx * light[0] + dy * light[1] + 0.55) / 1.4, 0, 1) ** 1.25
    shade = (0.04 + 0.96 * lit)[..., None] * color
    edge = np.clip((1 - d) * r / 1.5, 0, 1)[..., None]
    return shade, edge


THEMES = {
    "chatgpt": ("#10A37F", "#2DD4BF", "#050807", None, 11),
    "claude": ("#D97757", "#F2B880", "#080605", None, 17),
    "gemini": ("#4285F4", "#9B72CB", "#05060A", "#D96570", 29),
    "deepseek": ("#2563EB", "#38BDF8", "#05070B", None, 37),
    "perplexity": ("#1FB8CD", "#7CE8F5", "#05090B", None, 43),
    "copilot": ("#2E7CF6", "#FF6B8B", "#06070B", "#34D399", 53),
    "grok": ("#D4D8DF", "#F59E0B", "#050506", None, 61),
    "other": ("#E41C22", "#F57826", "#050505", None, 23),
}

for name, (c1_hex, c2_hex, base_hex, accent_hex, seed) in THEMES.items():
    c1 = hex_bgr(c1_hex)
    c2 = hex_bgr(c2_hex)
    base = hex_bgr(base_hex)

    img = np.zeros((H, W, 3), np.float32) + base
    img += halo(-30, 90, 185, c1, 0.48) + halo(750, 1230, 205, c2, 0.45)
    if accent_hex:
        img += halo(690, 150, 175, hex_bgr(accent_hex), 0.34)

    s1, e1 = sphere(250, 525, 302, (-0.62, -0.78), c1)
    s2, e2 = sphere(468, 772, 300, (0.62, 0.78), c2)
    img = img * (1 - e2) + s2 * e2
    img = img * (1 - e1) + s1 * e1

    rng = np.random.default_rng(seed)
    mono = rng.normal(0, 1, (H, W, 1)).astype(np.float32)
    chroma = rng.normal(0, 1, (H, W, 3)).astype(np.float32)
    noise = mono * 10.5 + chroma * 4.5
    lum = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)[..., None]
    img = img + noise * np.clip(lum / 60.0, 0.12, 1.25)

    dst = os.path.join(OUT_DIR, f"{name}.webp")
    cv2.imwrite(dst, np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
    print("Generated", dst)
