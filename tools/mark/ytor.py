# Gör markens ytor: assets/mark_sten.webp och assets/mark_rel.webp. Kör från repots rot: python3 tools/mark/ytor.py
# mark_sten: rött och grönt = stenens lutning, blått = höjd (mörka sprickor, ljusa kanter).
# mark_rel:  rött = jord med kokor och småsten, grönt = sand med vindränder, blått = snö med mjuka drivor. Allt är höjd.
# Alla bilder går att lägga sida vid sida utan skarv.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
R = np.random.default_rng(11)
def norm(a): a = a - a.min(); return a / a.max()
def fbm(n, beta, lo=1, sx=1.0, sy=1.0, ridged=False):   # brus som går runt i kanterna, format i frekvens
    f = np.fft.fftfreq(n) * n; fx, fy = np.meshgrid(f * sx, f * sy); r = np.hypot(fx, fy); r[0, 0] = 1
    s = np.fft.ifft2(np.fft.fft2(R.standard_normal((n, n))) * np.where(r < lo, 0, r ** -beta)).real; s /= s.std()
    return s
def warp(a, dx, dy):
    n = a.shape[0]; y, x = np.mgrid[0:n, 0:n].astype(float); return map_coordinates(a, [y + dy, x + dx], order=1, mode='wrap')
def voro(n, k, sy=1.0):   # avstånd till närmaste och näst närmaste punkt, med omslag
    p = R.random((k, 2)) * n; d1 = np.full((n, n), 1e9); d2 = d1.copy(); ident = np.zeros((n, n)); y, x = np.mgrid[0:n, 0:n].astype(float); v = R.random(k)
    for i, (px, py) in enumerate(p):
        dx = np.abs(x - px); dx = np.minimum(dx, n - dx); dy = np.abs(y - py); dy = np.minimum(dy, n - dy) * sy; d = np.hypot(dx, dy); m = d < d1
        d2 = np.where(m, d1, np.minimum(d2, d)); ident = np.where(m, v[i], ident); d1 = np.where(m, d, d1)
    return d1, d2, ident
def sten(n=1024):
    wx, wy = fbm(n, 1.9) * 26, fbm(n, 1.9) * 26; fx, fy = fbm(n, 1.9, 7) * 5, fbm(n, 1.9, 7) * 5
    h = np.zeros((n, n))
    for k, amp, cr, sy in ((26, 1.0, 9, 1.7), (130, 0.42, 4.5, 1.5), (620, 0.16, 2.2, 1.2)):   # stora block, mindre block och flisor: snett avhuggna ytor med sprickor emellan
        d1, d2, iv = voro(n, k, sy); gx, gy = np.meshgrid(np.arange(n), np.arange(n)); a = iv * 6.28 * 7
        tilt = (np.cos(a) * np.sin(gx / n * 6.283 * 2 + iv * 9) + np.sin(a) * np.sin(gy / n * 6.283 * 2 + iv * 5)) * 0.25
        edge = np.clip((d2 - d1) / cr, 0, 1); c = (iv * 0.75 + tilt) * amp - (1 - edge) ** 2 * 0.55 * amp
        h += warp(c, wx + fx, wy + fy)
    y = np.arange(n)[:, None] / n; lag = warp(np.repeat(np.sin(y * 6.283 * 9) * 0.5 + np.sin(y * 6.283 * 23 + 1) * 0.3, n, 1), np.zeros((n, n)), fbm(n, 2.0) * 30)   # vågräta lager i berget
    h += lag * 0.16 + fbm(n, 1.5, 3) * 0.10 + fbm(n, 1.0, 24) * 0.022
    return gaussian_filter(h, 0.7, mode='wrap')
def packa(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1)
    lo = gaussian_filter(h, 34, mode='wrap'); cav = h - gaussian_filter(h, 9, mode='wrap'); b = np.clip(0.5 + (h - lo) * 0.42 + cav * 0.55, 0, 1)
    return np.stack([0.5 - gx / l * 0.5, 0.5 + gy / l * 0.5, b], -1)
def rel(n=512):
    d1, d2, iv = voro(n, 900); q = warp(np.clip(1 - d1 / 9, 0, 1) ** 0.6 * (iv > 0.55) * (0.4 + iv * 0.6), fbm(n, 1.4, 6) * 2, fbm(n, 1.4, 6) * 2)
    jord = norm(fbm(n, 1.25, 4)) * 0.55 + q * 0.5 + norm(fbm(n, 0.6, 40)) * 0.16
    y = np.arange(n)[:, None] / n; ph = np.repeat(y * 6.283 * 14, n, 1) + fbm(n, 2.1, 1, 1.0, 1.0) * 1.5; s = (np.sin(ph) * 0.5 + 0.5) ** 1.5
    sand = s * 0.5 * np.clip(0.75 + fbm(n, 1.8) * 0.3, 0.1, 1.2) + norm(fbm(n, 0.45, 50)) * 0.22 + norm(fbm(n, 1.9, 2)) * 0.3
    sno = norm(fbm(n, 2.0, 2)) * 0.8 + norm(fbm(n, 0.9, 30)) * 0.12
    return np.stack([norm(jord), norm(sand), norm(sno)], -1)
def spara(a, namn, q): Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8)).save(namn, quality=q, method=6)
spara(packa(sten(), 26), 'assets/mark_sten.webp', 78); spara(rel(), 'assets/mark_rel.webp', 86)
