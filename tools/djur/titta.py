# Snabb titt på en form utan att göra nät: python3 titta.py radjur 0.005 ut.png
import sys, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, distance_transform_edt
import former
def bild(L, yaw, c, w, h, px, pitch=0):
  ya, pi = np.radians(yaw), np.radians(pitch); f = -np.array([np.sin(ya) * np.cos(pi), np.sin(pi), np.cos(ya) * np.cos(pi)]); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f)
  W, Hh = int(w / px), int(h / px); X, Y = np.meshgrid((np.arange(W) - W / 2) * px, (Hh / 2 - np.arange(Hh)) * px); P = np.array(c) + X[..., None] * r + Y[..., None] * u - f * 1.2; P = P.reshape(-1, 3); t = np.zeros(len(P)); hit = np.zeros(len(P), bool)
  S = lambda q: L.samp(q); inside = lambda q: ((np.c_[np.abs(q[:, 0]), q[:, 1:]] >= L.lo) & (np.c_[np.abs(q[:, 0]), q[:, 1:]] <= L.lo + L.H * (L.n - 1))).all(1)
  act = np.arange(len(P)); H = L.H; lo, hi = L.lo, L.lo + H * (L.n - 1); lo = np.array([-hi[0], lo[1], lo[2]])
  a0 = (lo - P) / np.where(abs(f) < 1e-9, 1e-9, f); a1 = (hi - P) / np.where(abs(f) < 1e-9, 1e-9, f); t0 = np.minimum(a0, a1).max(1); t1 = np.maximum(a0, a1).min(1); t = np.maximum(t0, 0); act = act[t1 > t0]
  for _ in range(160):
    q = P[act] + f * t[act][:, None]; i = np.clip(((np.c_[np.abs(q[:, 0]), q[:, 1:]] - L.lo) / H + .5).astype(int), 0, L.n - 1); v = L.D[i[:, 0], i[:, 1], i[:, 2]]
    g = v <= 0; hit[act[g]] = True; t[act] += np.maximum(v - 1.8 * H, .5 * H); act = act[~g & (t[act] < t1[act])]
    if not len(act): break
  q = P[hit] + f * t[hit][:, None]
  for _ in range(6): q -= f * np.clip(-S(q), -L.H, L.H)[:, None] * .7
  e = L.H; n = np.stack([S(q + np.eye(3)[i] * e) - S(q - np.eye(3)[i] * e) for i in range(3)], 1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
  l = np.array([.3, .8, .5]) @ np.eye(3); l = u * .7 - f * .6 + r * .35; l /= np.linalg.norm(l); s = .18 + .75 * np.clip(n @ l, 0, 1) + .12 * np.clip(n @ u, -1, 1)
  im = np.full(len(P), .92); im[hit] = s * .9; return np.uint8(np.clip(im.reshape(Hh, W), 0, 1)**.8 * 255)
if __name__ == '__main__':
  D = former.FORMER[sys.argv[1]](float(sys.argv[2])); L, h = D['L'], D['h']; L.D = distance_transform_edt(L.F > 0, L.H).astype(np.float32); hi = L.lo + L.H * (L.n - 1); cy, cz = (L.lo[1] + hi[1]) / 2, (L.lo[2] + hi[2]) / 2; sz = max(hi[1] - L.lo[1], hi[2] - L.lo[2]) * 1.02; px = sz / 560
  c = h.p(.06, .05); hs = h.p(.2, 0) - h.p(0, 0); hw = np.linalg.norm(hs) * 1.9
  if len(sys.argv) > 4: hw *= float(sys.argv[4])
  A = [bild(L, a, (0, cy, cz), sz, sz, px) for a in (90, 40, 0, 200)]; B = [bild(L, a, c, hw, hw, hw / 560) for a in (90, 45, 5, 130)]
  Image.fromarray(np.vstack([np.hstack(A), np.hstack(B)])).save(sys.argv[3])
