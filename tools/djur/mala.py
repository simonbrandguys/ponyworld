# Målar djurens yta: färgteckning, hårstrån som följer kroppen, ögon och horn. Allt bakas in i bilderna, så spelet behöver bara visa dem.
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)**2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
RG = np.random.default_rng(5); NV = 128
def brus(sig): q = gaussian_filter(RG.standard_normal((NV,) * 3), sig, mode='wrap'); return (q / q.std()).astype(np.float32)
B0, B1 = brus(.75), brus(1.6)
def nz(q, f, B=None): return map_coordinates(B1 if B is None else B, ((q * f) % NV).T, order=1, mode='grid-wrap')   # f: celler per meter
C = lambda *c: np.array(c, float) / 255
def mix(a, b, t): return a + (b - a) * (t[:, None] if np.ndim(t) else t)
def strak(p, d, cell, lang):  # hårstrån: bruset dras ut längs d
  n = max(5, int(lang / cell)) | 1; k = (np.arange(n) - n // 2) * cell; w = np.hanning(n + 2)[1:-1]; s = np.zeros(len(p), np.float32)
  for a, b in zip(k, w): s += b * nz(p + d * a, 1 / cell, B0)
  return s / np.sqrt((w * w).sum()) / .9
def mala(D, p, n, ao, fin):
  """Ger färg (sRGB), lutningen av ytans strån och blankhet för varje punkt."""
  h = D['h']; col, flode, lang, grov, hud, gl, tips, extra = globals()['f_' + D['mal']](D, p, n)
  # flode: åt vilket håll håren ligger. lang: hårens längd. grov: hur mycket pälsen delar sig i tofsar. hud: 0 päls, 1 bar hud, klöv eller nos
  d = flode - (flode * n).sum(1)[:, None] * n; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6
  d = d + .22 * (np.stack([nz(p, 45), nz(p + .31, 45), nz(p + .67, 45)], 1)); d -= (d * n).sum(1)[:, None] * n; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6
  bb = np.cross(n, d); L = np.median(lang)
  def hojd(q): return .55 * strak(q, d, fin, L) + grov * strak(q, d, fin * 3.2, L * 2.2)
  e = fin * .6; h0 = hojd(p); g = ((hojd(p + bb * e) - h0) / e)[:, None] * bb + ((hojd(p + d * e) - h0) / e)[:, None] * d
  pk = (1 - hud); amp = (.00033 * (fin / .0017)) * pk; gh = g * amp[:, None]; q = np.linalg.norm(gh, axis=1); gh *= (np.minimum(q, .75) / np.maximum(q, 1e-6))[:, None]
  if extra is not None: gh = gh + extra
  ton = np.clip(h0, -2, 2) * pk; c = col * (1 + .115 * ton[:, None]); c = mix(c, tips, np.clip(.16 * (h0 - .5), 0, .35) * pk); c *= (1 + .07 * nz(p, 22) * pk)[:, None]
  c *= (.50 + .50 * ao**.9)[:, None]; return np.clip(c, 0, 1), gh, np.clip(gl, 0, 1)
def nx(n): return np.abs(n[:, 0])
def huvudmatt(D, p):
  h = D['h']; t, u = h.tu(p); ex, ey, ez, r = D['oga']; do = np.linalg.norm(np.c_[np.abs(p[:, 0]), p[:, 1:]] - np.array([ex, ey, ez]), axis=1) / r
  e0, e1 = D['ora']; l = np.linalg.norm(e1 - e0); a = (e1 - e0) / l; q = p - e0; et = (q @ a) / l; er = np.linalg.norm(q - (q @ a)[:, None] * a, axis=1); ora = ss(.05, .2, et) * (er < D['orb']); return t, u, do, et, ora
def f_radjur(D, p, n):
  x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; t, u, do, et, ora = huvudmatt(D, p); nj = nz(p, 30) * .5 + nz(p, 90) * .25; hk = ss(-.05, .02, t) * ss(.99, 1.085, y + .35 * (z - .5) + .02 * nj) * (1 - ora)
  rygg, sida, buk = C(118, 80, 52), C(146, 102, 68), C(200, 170, 134)
  up = n[:, 1]; c = mix(sida, rygg, ss(.2, .9, up + .12 * nj)); c = mix(c, buk, ss(.0, -.75, up + .15 * nj) * ss(.40, .55, y)); c = mix(c, C(172, 120, 76), ss(.58, .38, y) * .8); c = mix(c, C(122, 80, 50), ss(.16, .05, y) * .6)
  c = mix(c, buk, ss(.050, .02, x + .008 * nj) * ss(.4, .1, z * 0 + up) * ss(.56, .70, y) * ss(.30, .36, z) * ss(1.0, .8, y) * .55)
  sp = ss(.088, .066, np.hypot(x * .95, (y - .775) * .78) + .007 * nj) * ss(-.36, -.40, z); c = mix(c, C(240, 228, 206), sp)   # den ljusa spegeln bak
  a = mix(C(146, 98, 62), C(112, 84, 64), ss(.02, .12, t) * ss(.02, .05, u)); a = mix(a, C(176, 138, 102), ss(.02, -.02, u) * .8); a = mix(a, C(214, 190, 158), ss(2.3, 1.5, do) * .55); a = mix(a, C(226, 212, 190), ss(.005, -.018, u) * ss(.06, .11, t))
  a = mix(a, C(48, 36, 30), ss(.150, .172, t + .006 * nj) * ss(-.004, .008, u)); a = mix(a, C(232, 222, 206), ss(.155, .168, t) * ss(.004, -.006, u) * ss(-.03, -.012, u)); a = mix(a, C(230, 220, 204), ss(.0045, .0015, np.abs(t - .150 + .1 * (u - .02))) * ss(.010, .016, u) * .55)
  c = mix(c, a, hk); nos = ss(.178, .184, t) * ss(.004, .010, u) * (y > .9); c = mix(c, C(26, 20, 19), nos); c = mix(c, C(28, 20, 16), ss(1.42, 1.18, do))
  e0, e1 = D['ora']; fr = np.array([.75, .05, 1.]); fr /= np.linalg.norm(fr); inn = ss(.1, .6, (n * np.array([np.sign(1), 1, 1])) @ fr) * ss(.1, .25, et) * ora
  oc = mix(C(122, 78, 48), C(58, 40, 30), ss(.72, 1., et)); oc = mix(oc, C(214, 190, 164), inn * .9); oc = mix(oc, C(122, 92, 78), inn * ss(.35, .15, et) * .6); c = mix(c, oc, ora)
  klov = ss(.056, .049, y); c = mix(c, C(34, 28, 25), klov); hud = np.clip(klov + nos + ss(1.35, 1.1, do), 0, 1); gl = np.clip(.55 * klov + .8 * nos + .6 * ss(1.3, 1.1, do), 0, 1)
  f = np.zeros_like(p); f[:] = (0, -.45, -.9); ben = ss(.66, .54, y) + ss(.20, .30, z) * ss(.55, .6, y); f = mix(f, np.array([0, -1, -.12]), np.clip(ben, 0, 1)); hals = ss(.84, .98, y); f = mix(f, np.array([0, -.9, -.45]), hals); f = mix(f, -h_A(D) * 1. + np.array([0, .12, 0]), hk); f = mix(f, (e1 - e0) / np.linalg.norm(e1 - e0), ora)
  lang = np.full(len(p), .017); grov = .17 * (1 - hk) * ss(.3, .6, y) + .08; return c, f, lang, grov, hud, gl, C(226, 184, 134), None
def h_A(D): return D['h'].A
def f_rav(D, p, n):
  x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; t, u, do, et, ora = huvudmatt(D, p); nj = nz(p, 60) * .5 + nz(p, 160) * .25; hk = ss(-.03, .015, t) * ss(.425, .465, y + .35 * (z - .33) + .01 * nj) * (1 - ora); up = n[:, 1]
  rod, rygg, vit, svart = C(192, 96, 38), C(160, 72, 28), C(238, 228, 212), C(34, 25, 22)
  c = mix(rod, rygg, ss(.3, .95, up + .15 * nj)); c = mix(c, C(196, 128, 74), ss(.3, -.3, up) * .5); c = mix(c, vit, ss(-.25, -.8, up + .2 * nj) * ss(.2, .24, y) * .85)
  br = ss(.052, .030, x + .012 * nj) * ss(-.015, .025, z - .17 - .62 * np.clip(y - .24, 0, 1)) * ss(.24, .28, y) * ss(.8, .4, up - 2 * np.clip(z - .29, 0, .2)) * (1 - hk); c = mix(c, vit, br)   # vit bringa och hals
  sv = ss(-.285, -.32, z); c = mix(c, mix(C(182, 92, 42), C(120, 62, 34), ss(.0, .9, up + .3 * nj) * .7 + .2 * ss(.2, 1.2, nz(p, 120))), sv); c = mix(c, vit, ss(-.625, -.665, z + .016 * nj))
  strumpa = ss(.170, .105, y + .010 * nj) * (1 - sv); c = mix(c, svart, strumpa)
  a = mix(C(196, 102, 44), C(176, 84, 34), ss(.02, .05, u)); a = mix(a, C(206, 132, 74), ss(.07, .13, t) * .5); kind = ss(.006, -.008, u - .10 * np.clip(t - .05, 0, 1) + .004 * nj - .010 * ss(.05, .02, t)) * (1 - ss(.035, .0, t) * ss(.338, .322, z + .006 * nj)); a = mix(a, vit, kind); a = mix(a, C(70, 44, 32), ss(.0075, .003, np.abs(u - .006 + .18 * (t - .085))) * ss(.072, .085, t) * ss(.115, .095, t) * .7)
  c = mix(c, a, hk); nos = ss(.164, .169, t) * ss(-.006, -.001, u) * (y > .38); c = mix(c, C(20, 16, 16), nos); mun = ss(.0022, .0008, np.abs(u + .0105 + .03 * (t - .17))) * ss(.085, .10, t) * hk; c = mix(c, C(40, 26, 22), mun * .85); c = mix(c, C(26, 17, 14), ss(1.55, 1.2, do))
  e0, e1 = D['ora']; fr = np.array([.42, 0, 1.]); fr /= np.linalg.norm(fr); inn = ss(.1, .6, n @ fr) * ss(.1, .25, et) * ora
  oc = mix(C(186, 96, 42), C(30, 22, 20), ss(.18, .42, et + .04 * nj)); oc = mix(oc, C(222, 204, 182), inn * .85); oc = mix(oc, C(96, 66, 56), inn * ss(.45, .2, et) * .6); c = mix(c, oc, ora)
  hud = np.clip(nos + ss(1.45, 1.15, do), 0, 1); gl = np.clip(.85 * nos + .6 * ss(1.35, 1.1, do), 0, 1)
  f = np.zeros_like(p); f[:] = (0, -.35, -.94); ben = np.clip(ss(.28, .20, y) + .7 * ss(.16, .22, z) * ss(.25, .3, y), 0, 1); f = mix(f, np.array([0, -1, -.25]), ben * (1 - sv)); f = mix(f, np.array([0, -.35, -.93]), sv); f = mix(f, -h_A(D) + np.array([0, .1, 0]), hk); f[:, 0] += hk * ss(.06, .0, t) * .8; f = mix(f, (e1 - e0) / np.linalg.norm(e1 - e0), ora)
  lang = np.full(len(p), .021); grov = .12 + .36 * (1 - hk) * ss(.18, .24, y) * (1 - ora); return c, f, lang, grov, hud, gl, C(242, 196, 140), None
def drag(D, p, ben, hk, ora, hals):   # hårens riktning: bakåt på kroppen, neråt på benen, bakåt från nosen, utåt på öronen
  f = np.zeros_like(p); f[:] = (0, -.45, -.9); f = mix(f, np.array([0, -1, -.12]), np.clip(ben, 0, 1)); f = mix(f, np.array([0, -.9, -.45]), hals); f = mix(f, -h_A(D) + np.array([0, .12, 0]), hk); e0, e1 = D['ora']; return mix(f, (e1 - e0) / np.linalg.norm(e1 - e0), ora)
def oron(D, p, n, et, ora, ut, spets, inne, djup, fram):
  fr = np.array(fram, float); fr /= np.linalg.norm(fr); inn = ss(.1, .6, n @ fr) * ss(.1, .25, et) * ora; c = mix(ut, spets, ss(.7, 1., et)); c = mix(c, inne, inn * .9); return mix(c, djup, inn * ss(.4, .15, et) * .65)
def f_alg(D, p, n):
  x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; t, u, do, et, ora = huvudmatt(D, p); nj = nz(p, 15) * .5 + nz(p, 45) * .25; up = n[:, 1]; hk = ss(-.10, .05, t) * ss(1.38, 1.52, y) * ss(.92, 1.04, z + .3 * (y - 1.6)) * (1 - ora)
  c = mix(C(84, 62, 46), C(104, 78, 58), ss(.2, .95, up + .12 * nj)); c = mix(c, C(58, 42, 32), ss(1.45, 1.1, y + .05 * nj)); c = mix(c, C(112, 86, 64), ss(.1, .9, z) * ss(1.6, 1.85, y + .03 * nj) * .7); c = mix(c, C(50, 37, 29), ss(.62, .95, z) * ss(1.62, 1.40, y))
  c = mix(c, C(168, 150, 128), ss(.98, .78, y + .05 * nj)); c = mix(c, C(140, 122, 102), ss(.25, .1, y) * .6)
  a = mix(C(84, 62, 46), C(70, 52, 40), ss(.05, .3, t)); a = mix(a, C(112, 92, 74), ss(.42, .58, t) * .8); a = mix(a, C(120, 98, 78), ss(2.4, 1.5, do) * .5); a = mix(a, C(52, 38, 30), ss(-.06, -.13, u) * .6); c = mix(c, a, hk)
  nos = ss(.594, .612, t) * ss(.000, .025, u) * ss(-.075, -.045, u + .5 * (t - .6) * 0); c = mix(c, C(40, 32, 29), nos * .9); mun = ss(.010, .004, np.abs(u + .088)) * ss(.42, .47, t) * hk; c = mix(c, C(34, 26, 23), mun * .8); c = mix(c, C(24, 17, 14), ss(1.42, 1.18, do))
  c = mix(c, oron(D, p, n, et, ora, C(92, 70, 54), C(58, 44, 36), C(168, 148, 126), C(104, 82, 68), (.55, .1, 1.)), ora); klov = ss(.112, .100, y); c = mix(c, C(32, 27, 25), klov); hud = np.clip(klov + nos * .8 + ss(1.35, 1.1, do), 0, 1); gl = np.clip(.5 * klov + .5 * nos + .6 * ss(1.3, 1.1, do), 0, 1)
  skagg = ss(.06, .03, x) * ss(1.60, 1.52, y) * ss(1.0, 1.04, z); f = drag(D, p, ss(1.25, 1.02, y) + skagg, hk, ora, ss(.25, .5, z) * ss(1.1, 1.3, y)); man = ss(.05, .4, z) * ss(1.5, 1.8, y); f[:, 1] += man * (1 - hk) * .4
  return c, f, np.full(len(p), .034), .10 + .16 * (1 - hk) * ss(.7, 1.1, y), hud, gl, C(170, 134, 102), None
def f_ren(D, p, n):
  x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; t, u, do, et, ora = huvudmatt(D, p); nj = nz(p, 24) * .5 + nz(p, 70) * .25; up = n[:, 1]; hk = ss(-.05, .03, t) * ss(.86, .95, y) * ss(.66, .73, z + .3 * (y - 1.)) * (1 - ora)
  c = mix(C(122, 102, 82), C(104, 84, 66), ss(.2, .9, up + .15 * nj)); c = mix(c, C(168, 148, 124), ss(.03, .008, np.abs(y - .82 + .04 * nj - .05 * z)) * ss(.35, .2, np.abs(z)) * .45); c = mix(c, C(206, 192, 168), ss(-.2, -.8, up + .2 * nj) * ss(.5, .62, y) * .8)
  c = mix(c, C(214, 203, 182), ss(.10, .46, z + .22 * (y - .9) + .07 * nj) * ss(.62, .72, y)); c = mix(c, C(238, 231, 216), ss(.53, .47, x * 0 + .59 + z * -.0 - ss(-.50, -.58, z + .02 * nj) * .14) * ss(.72, .78, y) * 1.)
  c = mix(c, C(96, 78, 64), ss(.62, .50, y + .02 * nj)); c = mix(c, C(214, 202, 182), ss(.155, .13, y) * ss(.085, .095, y) * .8)
  a = mix(C(196, 182, 158), C(104, 84, 68), ss(-.02, .09, t + .02 * nj)); a = mix(a, C(222, 212, 194), ss(.275, .315, t + .008 * nj)); a = mix(a, C(200, 186, 162), ss(-.055, -.085, u)); a = mix(a, C(188, 168, 142), ss(2.1, 1.5, do) * .6); c = mix(c, a, hk)
  nos = ss(.330, .338, t) * ss(-.012, .0, u) * (y > .8); c = mix(c, C(84, 68, 60), nos * .8); mun = ss(.006, .002, np.abs(u + .030)) * ss(.245, .27, t) * hk; c = mix(c, C(70, 54, 46), mun * .7); c = mix(c, C(26, 19, 16), ss(1.42, 1.18, do))
  c = mix(c, oron(D, p, n, et, ora, C(140, 120, 98), C(92, 76, 62), C(222, 212, 194), C(150, 124, 106), (.6, 0, 1.)), ora); klov = ss(.085, .076, y); c = mix(c, C(36, 31, 29), klov); hud = np.clip(klov + nos * .6 + ss(1.35, 1.1, do), 0, 1); gl = np.clip(.5 * klov + .35 * nos + .6 * ss(1.3, 1.1, do), 0, 1)
  man = ss(.25, .42, z) * ss(.6, .7, y) * (1 - hk); f = drag(D, p, ss(.72, .60, y) + man * .8, hk, ora, ss(.2, .35, z) * ss(.65, .8, y)); return c, f, np.full(len(p), .030), .10 + .18 * (1 - hk) * ss(.45, .65, y) + .16 * man, hud, gl, C(232, 216, 188), None
def f_far(D, p, n):
  x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; t, u, do, et, ora = huvudmatt(D, p); nj = nz(p, 60) * .5 + nz(p, 160) * .25; up = n[:, 1]; lugg = ss(.012, .026, u - .55 * np.clip(t, 0, .1) + .004 * nj) * ss(.040, .020, t); hk = ss(.000, .012, t + .004 * nj) * ss(-.095, -.075, u) * (1 - ora) * (1 - lugg) * (z > .3); ben = ss(.345, .315, y + .008 * nj)
  ull = np.clip(1 - hk - ora - ben, 0, 1); c = mix(C(226, 214, 190), C(246, 240, 226), ss(-.5, .7, up)); c = c * (1 - .16 * ss(.3, -1.4, nz(p, 46)))[:, None]; c = mix(c, C(196, 178, 148), ss(.44, .33, y + .02 * nj) * .5)
  sv = mix(C(46, 39, 36), C(62, 52, 47), ss(.0, 1., up)); c = mix(c, sv, np.clip(hk + ben, 0, 1)); c = mix(c, C(82, 68, 60), hk * ss(.16, .20, t) * .5); nos = ss(.203, .210, t) * ss(-.010, -.002, u) * hk; c = mix(c, C(24, 20, 19), nos); mun = ss(.0035, .001, np.abs(u + .020)) * ss(.155, .17, t) * hk; c = mix(c, C(20, 16, 15), mun * .7); c = mix(c, C(18, 14, 12), ss(1.42, 1.18, do))
  c = mix(c, oron(D, p, n, et, ora, C(52, 44, 40), C(40, 34, 31), C(122, 96, 86), C(92, 70, 62), (.25, -.1, 1.)), ora); klov = ss(.053, .046, y); c = mix(c, C(24, 21, 20), klov); hud = np.clip(klov + nos + ss(1.35, 1.1, do) + .85 * (hk + ben), 0, 1); gl = np.clip(.5 * klov + .55 * nos + .6 * ss(1.3, 1.1, do), 0, 1)
  f = drag(D, p, ben, hk, ora, np.zeros(len(p))); q = np.stack([nz(p + o, 75) for o in (.0, .37, .71)], 1); f = mix(f, q, ull)   # ullen krullar sig åt alla håll
  return c, f, np.full(len(p), .012), .10 + .40 * ull, hud, gl, C(252, 248, 238), None
def f_hare(D, p, n):
  x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; t, u, do, et, ora = huvudmatt(D, p); nj = nz(p, 90) * .5 + nz(p, 260) * .25; up = n[:, 1]; hk = ss(-.018, .006, t) * ss(.19, .212, y) * (1 - ora)
  c = mix(C(158, 122, 84), C(122, 94, 66), ss(.1, .9, up + .05 * nj)); c = mix(c, C(78, 60, 46), ss(.35, 1.6, nz(p, 430) + .4 * up) * .35 * ss(.08, .14, y)); c = mix(c, C(236, 228, 214), ss(-.25, -.7, up + .15 * nj) * ss(.03, .05, y)); c = mix(c, C(178, 134, 90), ss(.03, .10, z) * ss(.25, .19, y) * ss(.11, .14, y) * .7); c = mix(c, C(172, 136, 98), ss(.09, .05, y) * ss(-.3, .1, up) * .7)
  sv = ss(-.190, -.198, z); c = mix(c, mix(C(242, 238, 230), C(40, 32, 28), ss(.25, .6, up + .1 * nj)), sv)
  a = mix(C(150, 116, 82), C(128, 98, 70), ss(.0, .02, u)); a = mix(a, C(196, 168, 134), ss(2.0, 1.45, do) * .8); a = mix(a, C(232, 222, 206), ss(-.022, -.030, u)); a = mix(a, C(206, 182, 150), ss(.068, .082, t) * .7); c = mix(c, a, hk)
  nos = ss(.0885, .0915, t) * ss(-.009, -.005, u) * (y > .2); c = mix(c, C(112, 78, 70), nos); mun = ss(.0016, .0005, np.abs(u + .0135)) * ss(.066, .074, t) * hk; c = mix(c, C(70, 48, 40), mun * .8); c = mix(c, C(30, 22, 17), ss(1.36, 1.14, do))
  o = oron(D, p, n, et, ora, C(150, 118, 84), C(150, 118, 84), C(214, 184, 164), C(176, 134, 116), (.55, .05, 1.)); o = mix(o, C(28, 23, 21), ss(.84, .90, et + .02 * nj)); c = mix(c, o, ora); hud = np.clip(nos + ss(1.3, 1.1, do), 0, 1); gl = np.clip(.4 * nos + .6 * ss(1.28, 1.08, do), 0, 1)
  f = drag(D, p, ss(.085, .055, y) * .7, hk, ora, np.zeros(len(p))); tass = ss(.028, .016, y); f = mix(f, np.array([0, -.1, 1.]), tass); return c, f, np.full(len(p), .0115), .12 + .20 * (1 - hk) * ss(.05, .09, y) * (1 - ora), hud, gl, C(226, 190, 142), None
OGON = dict(radjur=((62, 36, 20), (24, 13, 8), (.56, .25)), rav=((206, 138, 44), (96, 52, 14), (.13, .36)),
  alg=((58, 36, 22), (22, 13, 9), (.55, .25)), ren=((66, 42, 26), (26, 16, 11), (.55, .24)), far=((128, 96, 54), (62, 42, 24), (.52, .20)), hare=((184, 122, 48), (104, 60, 22), (.36, .38)))
def oga(R, D):  # ögat: iris med strålar och pupill. (ljus, mörk, pupillens halva bredd och höjd)
  lj, mo, pu = OGON[D['mal']]; Y, X = np.mgrid[0:R, 0:R]; x, y = (X + .5) / R * 2 - 1, (Y + .5) / R * 2 - 1; r = np.hypot(x, y) / .74; a = np.arctan2(y, x); st = .5 + .25 * np.sin(a * 23) + .25 * np.sin(a * 41 + 1); k = ss(.35, .95, r + .18 * (st - .5))[..., None]
  c = C(*lj) * (1 - k) + C(*mo) * k; c = c * (.85 + .3 * st[..., None]); ut = ss(.96, 1.08, r)[..., None]; c = c * (1 - ut) + C(20, 13, 10) * ut; pp = ss(1.15, .88, np.sqrt((x / pu[0])**2 + (y / pu[1])**2))[..., None]; return np.clip(c * (1 - pp) + C(5, 4, 4) * pp, 0, 1)
def horn(R, W, D):
  Y, X = np.mgrid[0:R, 0:W]; a, l = Y / R, X / W; q = np.c_[np.cos(a.ravel() * 6.283) * .02, np.sin(a.ravel() * 6.283) * .02, l.ravel() * .25]; f = nz(q * np.array([1, 1, .25]), 420, B0).reshape(R, W); k = nz(q, 260).reshape(R, W) * ss(.55, .1, l)
  hh = .6 * f + .9 * k; c = mix(C(92, 68, 48), C(206, 184, 150), ss(*D.get('hornm', (.55, 1.)), l).ravel()).reshape(R, W, 3) * (1 + .16 * hh[..., None]); gx = np.gradient(hh, axis=1); gy = np.gradient(hh, axis=0); return np.clip(c, 0, 1), np.stack([.5 - .22 * gx, .5 - .22 * gy], -1)
