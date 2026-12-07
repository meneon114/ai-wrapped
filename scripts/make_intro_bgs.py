"""Generate tactile, film-grain 720x1284 Slide 01 backdrops using the ACTUAL
official ChatGPT (OpenAI), Claude, and Gemini SVG logos rasterized with CairoSVG.
"""
import io
import os
import cairosvg
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO_DIR = os.path.join(ROOT, "scripts", "logos")
OUT_DIR = os.path.join(ROOT, "public")
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 720, 1284
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def bgr(hex_code: str) -> np.ndarray:
    h = hex_code.lstrip("#")
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    return np.array([b, g, r], dtype=np.float32)


def halo(cx: float, cy: float, sigma: float, color: np.ndarray, k: float) -> np.ndarray:
    d2 = (xx - cx) ** 2 + (yy - cy) ** 2
    return np.exp(-d2 / (2.0 * sigma * sigma))[..., None] * color * k


def rasterize_svg(svg_path: str, size: int, replace_current_color: str | None = None) -> tuple[np.ndarray, np.ndarray]:
    with open(svg_path, "r", encoding="utf-8") as f:
        svg_text = f.read()
    if replace_current_color:
        svg_text = svg_text.replace("currentColor", replace_current_color)
    png_bytes = cairosvg.svg2png(bytestring=svg_text.encode("utf-8"), output_width=size, output_height=size)
    im = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    arr = np.array(im, dtype=np.float32)
    # RGBA -> BGR + alpha [0..1]
    bgr_img = arr[:, :, [2, 1, 0]]
    alpha = arr[:, :, 3:4] / 255.0
    return bgr_img, alpha


def composite_logo(
    canvas: np.ndarray,
    logo_bgr: np.ndarray,
    logo_alpha: np.ndarray,
    cx: int,
    cy: int,
    opacity: float = 0.92,
    light_falloff: bool = True,
) -> np.ndarray:
    lh, lw = logo_bgr.shape[:2]
    x0 = cx - lw // 2
    y0 = cy - lh // 2

    # Compute overlapping region between canvas and logo
    sx0 = max(0, -x0)
    sy0 = max(0, -y0)
    dx0 = max(0, x0)
    dy0 = max(0, y0)
    cw = min(lw - sx0, W - dx0)
    ch = min(lh - sy0, H - dy0)
    if cw <= 0 or ch <= 0:
        return canvas

    crop_bgr = logo_bgr[sy0 : sy0 + ch, sx0 : sx0 + cw].copy()
    crop_a = logo_alpha[sy0 : sy0 + ch, sx0 : sx0 + cw] * opacity

    if light_falloff:
        ly, lx = np.mgrid[sy0 : sy0 + ch, sx0 : sx0 + cw].astype(np.float32)
        nx = (lx - lw / 2.0) / (lw / 2.0)
        ny = (ly - lh / 2.0) / (lh / 2.0)
        # Subtle studio lighting: brighter top-left, moody shadow lower-right
        lit = np.clip((-nx * 0.42 - ny * 0.52 + 0.78), 0.36, 1.08)[..., None]
        crop_bgr = np.clip(crop_bgr * lit, 0, 255)

    out = canvas.copy()
    roi = out[dy0 : dy0 + ch, dx0 : dx0 + cw]
    out[dy0 : dy0 + ch, dx0 : dx0 + cw] = roi * (1.0 - crop_a) + crop_bgr * crop_a
    return out


def add_grain(img: np.ndarray, seed: int, mono_amp: float = 13.5, chroma_amp: float = 4.6) -> np.ndarray:
    rng = np.random.default_rng(seed)
    mono = rng.normal(0.0, 1.0, (H, W, 1)).astype(np.float32)
    chroma = rng.normal(0.0, 1.0, (H, W, 3)).astype(np.float32)
    noise = mono * mono_amp + chroma * chroma_amp
    lum = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)[..., None]
    # Heavy analog grain across lit shapes AND soft dark areas
    weight = np.clip(lum / 48.0, 0.20, 1.38)
    return np.clip(img + noise * weight, 0, 255).astype(np.uint8)


def save_webp(name: str, img_u8: np.ndarray) -> str:
    dst = os.path.join(OUT_DIR, name)
    cv2.imwrite(dst, img_u8, [cv2.IMWRITE_WEBP_QUALITY, 84])
    return dst


def make_chatgpt() -> str:
    silver = bgr("#E4E4E7")
    slate = bgr("#71717A")
    img = np.zeros((H, W, 3), dtype=np.float32) + bgr("#060607")
    img += halo(-20, 110, 220, silver, 0.30)
    img += halo(690, 1190, 250, slate, 0.38)
    img += halo(475, 860, 270, silver, 0.16)

    logo_bgr, logo_a = rasterize_svg(os.path.join(LOGO_DIR, "openai.svg"), 610, replace_current_color="#F4F4F5")
    img = composite_logo(img, logo_bgr, logo_a, cx=475, cy=860, opacity=0.92, light_falloff=True)
    return save_webp("intro-chatgpt.webp", add_grain(img, seed=101, mono_amp=14.5, chroma_amp=2.2))


def make_claude() -> str:
    terracotta = bgr("#D97757")
    deep_terra = bgr("#7E3219")
    img = np.zeros((H, W, 3), dtype=np.float32) + bgr("#0C0B0A")
    img += halo(-20, 100, 210, terracotta, 0.34)
    img += halo(710, 1210, 230, deep_terra, 0.34)
    img += halo(470, 860, 260, deep_terra, 0.28)

    logo_bgr, logo_a = rasterize_svg(os.path.join(LOGO_DIR, "claude-color.svg"), 640)
    img = composite_logo(img, logo_bgr, logo_a, cx=470, cy=860, opacity=0.95, light_falloff=False)
    return save_webp("intro-claude.webp", add_grain(img, seed=202, mono_amp=14.0, chroma_amp=4.8))


def make_gemini() -> str:
    g_blue = bgr("#3186FF")
    g_red = bgr("#F94543")
    g_yellow = bgr("#FABC12")
    g_green = bgr("#08B962")
    img = np.zeros((H, W, 3), dtype=np.float32) + bgr("#060810")
    img += halo(-20, 95, 220, g_blue, 0.44)
    img += halo(725, 240, 190, g_red, 0.24)
    img += halo(720, 1210, 240, g_green, 0.34)
    img += halo(140, 1180, 200, g_yellow, 0.22)
    img += halo(465, 855, 270, g_blue, 0.24)

    big_bgr, big_a = rasterize_svg(os.path.join(LOGO_DIR, "gemini-color.svg"), 670)
    img = composite_logo(img, big_bgr, big_a, cx=455, cy=855, opacity=0.95, light_falloff=False)
    return save_webp("intro-gemini.webp", add_grain(img, seed=303, mono_amp=14.0, chroma_amp=5.0))


def make_other() -> str:
    crimson = bgr("#E41C22")
    ember = bgr("#F57826")
    img = np.zeros((H, W, 3), dtype=np.float32) + 6.0
    img += halo(-20, 100, 200, crimson, 0.46)
    img += halo(720, 1210, 230, ember, 0.44)
    dx = (xx - 455.0) / 310.0
    dy = (yy - 825.0) / 310.0
    s = np.power(np.abs(dx) + 1e-6, 0.65) + np.power(np.abs(dy) + 1e-6, 0.65)
    mask = np.clip((1.0 - s) * 35.0, 0.0, 1.0)[..., None] * 0.88
    t = np.clip((dx + dy + 1.0) * 0.5, 0.0, 1.0)[..., None]
    col = crimson * (1.0 - t) + ember * t
    img = img * (1.0 - mask) + col * mask
    return save_webp("intro-other.webp", add_grain(img, seed=404, mono_amp=14.0, chroma_amp=4.6))


if __name__ == "__main__":
    for fn in (make_chatgpt, make_claude, make_gemini, make_other):
        out = fn()
        print("Wrote", out, os.path.getsize(out), "bytes")
