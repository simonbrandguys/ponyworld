# Verktyg för att forma djur: kroppen beskrivs som mått och blir ett fält där noll är ytan. x = åt sidan, y = upp, z = framåt, i meter.
# Samma metod som tools/hast/form.py, men rutnätet och måtten följer djuret.
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates

V = lambda *a: np.array(a, float)
def smin(a, b, k):
  h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def RX(d):  # lutning sett från sidan, grader
  c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def span(top, bot, w):  # tvärsnitt ur överlinjens och underlinjens (y, z) och halva bredden
  top, bot = np.array(top, float), np.array(bot, float); c = (top + bot) / 2; u = top - bot; r = np.linalg.norm(u) / 2
  return [0, *c, 0, *(u / r / 2), r, r, w]

class Lera:
  def __init__(s, lo, hi, H):
    s.lo, s.H = np.array(lo, float), H; s.n = np.ceil((np.array(hi) - s.lo) / H).astype(int) + 1
    s.F = np.full(s.n, 1., np.float32); s.ax = [s.lo[i] + H * np.arange(s.n[i]) for i in range(3)]
  def box(s, a, b, m):
    o = []
    for i in range(3):
      i0 = max(0, int((a[i] - m - s.lo[i]) / s.H)); i1 = min(s.n[i], int((b[i] + m - s.lo[i]) / s.H) + 2); o.append(slice(i0, max(i0, i1)))
    o = tuple(o); return o, np.stack(np.meshgrid(*[s.ax[i][o[i]] for i in range(3)], indexing='ij'), -1)
  def put(s, sl, d, k, op='+'):
    f = s.F[sl]; d = d.astype(np.float32); s.F[sl] = smin(f, d, k) if op == '+' else -smin(-f, d, k)
  def ell(s, c, r, k=.01, R=None, op='+'):
    c, r = np.array(c, float), np.array(r, float); R = np.eye(3) if R is None else R; m = max(r)
    sl, g = s.box(c - m, c + m, k * 1.6 + .01); q = (g - c) @ R; a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / r**2, axis=-1)
    s.put(sl, a * (a - 1) / np.maximum(b, 1e-6), k, op)
  def tube(s, st, k=.01, N=70, p=2., egg=0., op='+', caps=(1, 1)):
    """st: rader (c xyz, u xyz, r_upp, r_ner, r_sida). Tvärsnitten ligger vinkelrätt mot banan."""
    st = np.array(st, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(st[:, :3], axis=0), axis=1))]
    T = np.linspace(0, t[-1], N); S = PchipInterpolator(t, st, axis=0)(T); C = S[:, :3]; tg = np.gradient(C, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]
    U = S[:, 3:6] - (S[:, 3:6] * tg).sum(1)[:, None] * tg; U /= np.linalg.norm(U, axis=1)[:, None]; L = np.cross(tg, U)
    m = S[:, 6:9].max(); sl, g = s.box(C.min(0) - m, C.max(0) + m, k * 1.6 + .01); q = g.reshape(-1, 3); i = cKDTree(C).query(q, workers=-1)[1]
    ds = t[-1] / (N - 1); e = ((q - C[i]) * tg[i]).sum(1); fr = np.clip(i + e / ds, 0, N - 1); i0 = np.minimum(fr.astype(int), N - 2); w1 = (fr - i0)[:, None]
    mix = lambda M: M[i0] * (1 - w1) + M[i0 + 1] * w1
    Ci, Ui, Li, Ti, Ri = mix(C), mix(U), mix(L), mix(tg), mix(S[:, 6:9])
    d = q - Ci; a = (d * Ui).sum(1); b = (d * Li).sum(1); e = (d * Ti).sum(1)
    ra = np.where(a > 0, Ri[:, 0], Ri[:, 1]); rb = Ri[:, 2] * (1 - egg * np.clip(a / ra, -1, 1))
    w = np.zeros_like(e); z = fr <= 0; w[z] = np.minimum(e[z], 0) * caps[0]; z = fr >= N - 1; w[z] = np.maximum(e[z], 0) * caps[1]
    rho = ((np.abs(a) / ra)**p + (np.abs(b) / rb)**p + (np.abs(w) / np.minimum(ra, rb))**p)**(1 / p)
    l = np.sqrt(a * a + b * b + w * w); mn = np.minimum(ra, rb); dd = np.where(rho > 1e-3, (rho - 1) * l / np.maximum(rho, 1e-3), -mn); dd = np.maximum(dd, -mn)
    s.put(sl, dd.reshape(g.shape[:3]), k, op)
  # ben: rader (y, z, fram, bak, sida, x), uppifrån och ner
  def ben(s, rows, k, N=60, p=2.): s.tube([[r[5], r[0], r[1], 0, 0, 1, r[2], r[3], r[4]] for r in rows], k=k, N=N, p=p)
  def sx(s, y, z):  # hur långt ut ytan ligger, sett från sidan
    c = s.F[:, int(round((y - s.lo[1]) / s.H)), int(round((z - s.lo[2]) / s.H))]; w = np.where(c < 0)[0]
    if not len(w): return 0.
    i = w.max(); return s.ax[0][i] + s.H * c[i] / (c[i] - c[i + 1])
  def fara(s, pts, rad, dep, k):   # en fåra i ytan
    p = [(y, z, s.sx(y, z)) for y, z in pts]; s.tube([[x + rad - dep * (.25 if q in (0, len(p) - 1) else 1), y, z, 1, 0, 0, rad, rad, rad] for q, (y, z, x) in enumerate(p)], k=k, op='-')
  def muskel(s, pts, rad, k, up=.35):   # en lång muskel som ligger delvis nere i ytan
    p = [(y, z, s.sx(y, z), q) for (y, z), q in zip(pts, rad)]; s.tube([[x - q * (1 - up), y, z, 1, 0, 0, q, q, q * 1.5] for y, z, x, q in p], k=k)
  def mjuk(s, sig, mask):  # mjukar upp formen där mask(y, z) är 1
    G = gaussian_filter(s.F, [sig / s.H] * 3); M = mask(s.ax[1][None, :, None], s.ax[2][None, None, :]); s.F = (s.F * (1 - M) + G * M).astype(np.float32)
  def samp(s, q): return map_coordinates(s.F, ((np.c_[np.abs(q[:, 0]), q[:, 1:]] - s.lo) / s.H).T, order=1, mode='nearest')

class Huvud:
  """Huvudets egna mått: t längs nosen, u uppåt pannan, från nackens punkt O. lut: hur brant nosen pekar ner, i grader."""
  def __init__(s, L, O, lut):
    a = np.radians(lut); s.L, s.O, s.A, s.B = L, V(*O), V(0, -np.sin(a), np.cos(a)), V(0, np.cos(a), np.sin(a)); s.R = np.stack([V(1, 0, 0), s.B, s.A], 1)
  def p(s, t, u, x=0): return s.O + s.A * t + s.B * u + V(x, 0, 0)
  def tu(s, q): d = q - s.O; return d @ s.A, d @ s.B
  def rad(s, t, l, u, x): a, b = s.p(t, u), s.p(t, l); return span(a[1:], b[1:], x)
  def klump(s, t, u, x, r, k, op='+', rot=0): s.L.ell(s.p(t, u, x), r, k, s.R @ RX(rot), op)
  def yta(s, t, u): q = s.p(t, u); return s.L.sx(q[1], q[2])
  # Ögat: en grop med lock. r: ögonglobens radie, hl, hu, hd: öppningens halva längd, höjd uppåt och nedåt, lut: öppningens lutning.
  def oga(s, t, u, r, hl, hu, hd, lut=.3, ut=.72):
    L = s.L; X = s.yta(t, u); ex = X - r * ut; c = s.p(t, u, 0); sh = r * 1.14
    L.ell(s.p(t, u, X + r * .1), (r * .6, r * .75, r * 1.25), r * .4, s.R, '-')
    L.ell(s.p(t, u, ex), (sh,) * 3, r * .25)
    sl, g = L.box(s.p(t, u, X) - r * 2, s.p(t, u, X) + r * 2, .004); q = g - s.O; tt, uu, x = q @ s.A, q @ s.B, g[..., 0]
    k = np.clip(1 - ((tt - t) / hl)**2, 0, 1); e = uu - (u + lut * (tt - t)); d = np.where(e > 0, e - hu * k**.62, -e - hd * k**.7) * .9
    d = np.maximum(d, (ex + r * .18) - x); d = np.maximum(d, np.abs(tt - t) - hl); f = L.F[sl]; L.F[sl] = -smin(-f, d.astype(np.float32), r * .07)
    return [float(ex), *map(float, c[1:]), float(r)]
  # Örat: från fäste e0 till spets e1. rader: (läge 0-1, tjocklek, halva bredden). fram: åt vilket håll skålen är öppen.
  def ora(s, e0, e1, rader, fram, djup=.8, k=.012, skal=.0025):
    e0, e1 = np.array(e0, float), np.array(e1, float); ed = (e1 - e0) / np.linalg.norm(e1 - e0); ef = V(*fram); ef -= ef @ ed * ed; ef /= np.linalg.norm(ef)
    E = lambda t, rf, rs, off=0: [*(e0 + (e1 - e0) * t + ef * off), *ef, rf, rf, rs]
    s.L.tube([E(*r) for r in rader], k=k)
    s.L.tube([E(t, max(rf * djup, .0012), max(rs - skal, .0012), rf * .85) for t, rf, rs in rader if .1 < t < .95], k=skal * .8, op='-')
    return e0, e1, ef
