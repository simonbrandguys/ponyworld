# Gör ett djur till en spelmodell: nät i två storlekar, yta med päls, djupkarta, skelett och vikter.
# Körs av bygg.sh: python3 modell.py <djur> <utmapp>. Kräver bpy, numpy, scipy, scikit-image och pillow.
import sys, os, json, math, struct, numpy as np, bpy, bmesh
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import former, mala
from lera import V
namn, UT = sys.argv[1], sys.argv[2]; S = int(sys.argv[3]) if len(sys.argv) > 3 else 1024; REM = 64 / 1024   # nedersta remsan i bilden: ögat och hornen
D = former.FORMER[namn](); L, h = D['L'], D['h']; H = L.H; L.D = distance_transform_edt(L.F > 0, H).astype(np.float32)
ss = mala.ss
def falt(A, q): return map_coordinates(A, ((np.c_[np.abs(q[:, 0]), q[:, 1:]] - L.lo) / H).T, order=1, mode='nearest')
def grad(f, q, e): return np.stack([f(q + np.eye(3)[i] * e) - f(q - np.eye(3)[i] * e) for i in range(3)], 1) / (2 * e)
# ---- nät ----
i0 = int(round(-L.lo[0] / H)); G = L.F[i0:]; G = np.concatenate([G[:0:-1], G], 0); v, f, _, _ = marching_cubes(G, 0., spacing=(H,) * 3); v += np.array([-(L.F.shape[0] - i0 - 1) * H, L.lo[1], L.lo[2]])
bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('d'); me.from_pydata(v.tolist(), [], f.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
b = bmesh.new(); b.from_mesh(me)
# lösa smådelar inuti kroppen tas bort
seen = set(); parts = []
for s0 in b.verts:
  if s0.index in seen: continue
  st = [s0]; seen.add(s0.index); P_ = []
  while st:
    q = st.pop(); P_.append(q)
    for e in q.link_edges:
      o = e.other_vert(q)
      if o.index not in seen: seen.add(o.index); st.append(o)
  parts.append(P_)
parts.sort(key=len); bmesh.ops.delete(b, geom=[q for p in parts[:-1] for q in p], context='VERTS')
bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True, dist=1e-4); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(me); b.free()
VC = lambda m: np.array([q.co[:] for q in m.vertices]); co = VC(me); ht, hu = h.tu(co); oc = np.array(D['oga'][:3]); huv = (ht > -.02) & (co[:, 1] > h.O[1] - .30 * 1); do = np.linalg.norm(co - oc, axis=1); r = D['oga'][3]
w = np.ones(len(co)); w[huv] = .35; w[(co[:, 1] < D['fram'][2][0])] = .55; w[do < r * 2] = .12; w[do < r * 1.45] = .0
g = ob.vertex_groups.new(name='k'); [g.add(np.where(w == q)[0].tolist(), float(q), 'REPLACE') for q in np.unique(w)]
def dec(o, n, grp=False):
  bpy.context.view_layer.objects.active = o; m = o.modifiers.new('x', 'DECIMATE'); m.ratio = min(1, n / len(o.data.polygons)); m.use_collapse_triangulate = True
  if grp: m.vertex_group = 'k'; m.vertex_group_factor = .8
  bpy.ops.object.modifier_apply(modifier='x')
dec(ob, D['tri'] // 2, True); me = ob.data
c0 = VC(me); ht, hu = h.tu(c0); k = 1 + .9 * ss(-.06, .03, ht) * (c0[:, 1] > h.O[1] - .4 * (h.O[1] - D['fram'][0][0])); ce = h.p(.05, 0); k *= 1 + .25 * ss(D['fram'][1][0], 0, c0[:, 1]); me.vertices.foreach_set('co', (ce + (c0 - ce) * k[:, None]).astype(np.float32).ravel())   # huvudet får fler bildpunkter
mc = np.array([c0[list(q.vertices)].mean(0) for q in me.polygons]); mt = h.tu(mc)[0]; zm = (D['fram'][1][1] + D['bak'][1][1]) / 2   # benen, halsen, huvudet och svansen packas var för sig, annars blir halva bilden tom
grp = np.where(mc[:, 1] < D['fram'][1][0] * .93, 1, 0) * (1 + (mc[:, 2] < zm)); grp[(mc[:, 1] < D['fram'][2][0]) & (grp > 0)] += 2; grp[mc[:, 2] < D['svans'][0][1] - .015] = 5; grp[(grp == 0) & (mc[:, 1] > D['rygg'][4][0]) & (mc[:, 2] > D['rygg'][3][1])] = 6; grp[(grp == 6) & (mt > -.03)] = 7
bpy.context.tool_settings.mesh_select_mode = (False, False, True)
for gi in np.unique(grp):
  me.vertices.foreach_set('select', np.zeros(len(me.vertices), bool)); me.edges.foreach_set('select', np.zeros(len(me.edges), bool)); me.polygons.foreach_set('select', grp == gi); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='ADD', margin=.003, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
e_ = np.array([q.vertices[:] for q in me.polygons]); ee = np.sort(np.concatenate([e_[:, [0, 1]], e_[:, [1, 2]], e_[:, [2, 0]]]), 1); uu, cc = np.unique(ee, axis=0, return_counts=True); bv = np.unique(uu[cc == 1]); print('kant', len(bv), np.abs(c0[bv, 0]).max()); c0[bv, 0] = 0; c0[:, 0] = np.maximum(c0[:, 0], 0); me.vertices.foreach_set('co', c0.astype(np.float32).ravel()); me.update()
o2 = ob.copy(); o2.data = me.copy(); bpy.context.scene.collection.objects.link(o2); dec(o2, D['tri'] // 2 * .2)
def fin(q):  # fina normaler ur fältet
  p2 = q.copy()
  for _ in range(3): gg = grad(L.samp, p2, H); p2 -= np.clip(L.samp(p2), -.004, .004)[:, None] * gg / np.maximum((gg * gg).sum(1), .2)[:, None]
  gg = grad(L.samp, p2, H * 1.2); return p2, gg / np.maximum(np.linalg.norm(gg, axis=1), 1e-6)[:, None]
def arr(o):
  m = o.data; P = VC(m); T = np.array([q.vertices[:] for q in m.polygons]); li = np.array([q.loop_indices[:] for q in m.polygons]); uv = np.zeros(len(m.loops) * 2); m.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[li]; uv[..., 1] = REM + uv[..., 1] * (1 - REM)
  vn = np.zeros(len(P) * 3); m.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3); _, N = fin(P); bad = (N * vn).sum(1) < .3; N[bad] = vn[bad]; N[P[:, 0] < 1e-5, 0] = 0; N /= np.linalg.norm(N, axis=1)[:, None]; return P, N, T, uv
P, N, T, UV = arr(ob); lod = arr(o2); print('tri', len(T) * 2, len(lod[2]) * 2)
# ---- ytan: varje bildpunkt får sin plats på kroppen ----
tid = np.full((S, S), -1, np.int32); bar = np.zeros((S, S, 3), np.float32)
for i, uv in enumerate(UV):
  q = uv * S - .5; a = np.maximum(np.floor(q.min(0)).astype(int), 0); bb = np.minimum(np.ceil(q.max(0)).astype(int) + 1, S)
  if (bb <= a).any(): continue
  X, Y = np.meshgrid(np.arange(a[0], bb[0]), np.arange(a[1], bb[1])); A, B, C = q; d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
  if abs(d) < 1e-9: continue
  w0 = ((B[1] - C[1]) * (X - C[0]) + (C[0] - B[0]) * (Y - C[1])) / d; w1 = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / d; w2 = 1 - w0 - w1; m = (w0 > -1e-3) & (w1 > -1e-3) & (w2 > -1e-3); tid[Y[m], X[m]] = i; bar[Y[m], X[m]] = np.stack([w0, w1, w2], -1)[m]
M = tid >= 0; ti = tid[M]; w = bar[M]; p = (P[T[ti]] * w[..., None]).sum(1); n = (N[T[ti]] * w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1)[:, None]
mm = 1000 * np.sqrt(np.linalg.norm(np.cross(P[T][:, 1] - P[T][:, 0], P[T][:, 2] - P[T][:, 0]), axis=1).sum() / 2 / M.sum()); print('fyllt', M.mean().round(3), 'mm/pixel', mm.round(2))
# Det glesa nätet: trianglar som hamnat över en skarv i bilden får nya platser, räknade ur den fina triangel som ligger närmast.
def laga(lod):
  lP, lN, lT, lU = lod; PM = np.full((S, S, 3), 9., np.float32); PM[M] = p; c = lP[lT].mean(1); ux = np.clip((lU.mean(1) * S).astype(int), 0, S - 1); el = np.linalg.norm(lP[lT][:, [1, 2, 0]] - lP[lT], axis=2).max(1); fel = np.linalg.norm(PM[ux[:, 1], ux[:, 0]] - c, axis=1) > .30 * el + .002
  nr = cKDTree(p).query(c[fel])[1]; t3 = ti[nr]; A3, u3 = P[T[t3]], UV[t3]; E1, E2 = A3[:, 1] - A3[:, 0], A3[:, 2] - A3[:, 0]; g11, g12, g22 = (E1 * E1).sum(1), (E1 * E2).sum(1), (E2 * E2).sum(1); dt_ = np.maximum(g11 * g22 - g12 * g12, 1e-16); nU = np.zeros((fel.sum(), 3, 2))
  for j in range(3): q = lP[lT[fel][:, j]] - A3[:, 0]; b1, b2 = (q * E1).sum(1), (q * E2).sum(1); a1, a2 = (g22 * b1 - g12 * b2) / dt_, (g11 * b2 - g12 * b1) / dt_; nU[:, j] = u3[:, 0] + a1[:, None] * (u3[:, 1] - u3[:, 0]) + a2[:, None] * (u3[:, 2] - u3[:, 0])
  ext = np.abs(nU - nU.mean(1, keepdims=True)).max((1, 2)) < .12; i = np.where(fel)[0][ext]; lU = lU.copy(); lU[i] = nU[ext]; print('glest nät: lagade', len(i), 'av', len(lT)); return lP, lN, lT, lU
lod = laga(lod)
p2, hn = fin(p); bad = (hn * n).sum(1) < .35; hn[bad] = n[bad]; p2[bad] = p[bad]
ao = np.mean([np.clip(falt(L.D, p2 + hn * d) / d, 0, 1) for d in np.array([.012, .03, .07, .15]) * D['rygg'][1][0] / .79 * 1.], 0)
col, gh, gl = mala.mala(D, p2, hn, ao, D['fin'])   # färg, lutning av stråna och blankhet
m_ = hn - gh; m_ /= np.linalg.norm(m_, axis=1)[:, None]
# samma tangentram som spelets shader räknar ut
e1, e2 = P[T][:, 1] - P[T][:, 0], P[T][:, 2] - P[T][:, 0]; d1, d2 = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]; fn = np.cross(e1, e2); fa = (fn * fn).sum(1) + 1e-20
c1, c2 = np.cross(e2, fn) / fa[:, None], np.cross(fn, e1) / fa[:, None]; Tu = c1 * d1[:, :1] + c2 * d2[:, :1]; Tv = c1 * d1[:, 1:] + c2 * d2[:, 1:]; kk = np.maximum(np.linalg.norm(Tu, axis=1), np.linalg.norm(Tv, axis=1)) + 1e-9; Tu /= kk[:, None]; Tv /= kk[:, None]
TT, BB = Tu[ti], Tv[ti]; TT = TT - (TT * n).sum(1)[:, None] * n; BB = BB - (BB * n).sum(1)[:, None] * n; Z = (m_ * n).sum(1); a, bq, c = (TT * TT).sum(1), (TT * BB).sum(1), (BB * BB).sum(1); r1, r2 = (m_ * TT).sum(1), (m_ * BB).sum(1); dd = a * c - bq * bq + 1e-9
t = np.stack([(c * r1 - bq * r2) / dd, (a * r2 - bq * r1) / dd, np.maximum(Z, .2)], 1); t /= np.linalg.norm(t, axis=1)[:, None]; t[:, 2] = 0
ix = distance_transform_edt(~M, return_distances=False, return_indices=True)
def bild(x, bak): im = np.zeros((S, S, x.shape[1])); im[M] = x; return im[ix[0], ix[1]]
nm = bild(t, 0) * .5 + .5; nm[..., 2] = bild(gl[:, None], 0)[..., 0]; cm = bild(col, 0); R = int(S * REM); eb, hb = mala.oga(R, D), mala.horn(R, S - R, D)
cm[:R, :R] = eb; cm[:R, R:] = hb[0]; nm[:R, :] = (.5, .5, 1); nm[:R, R:, :2] = hb[1]; nm[:R, R:, 2] = .35
os.makedirs(UT, exist_ok=True); sp = lambda a, fn, q: Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)[::-1]).save(f'{UT}/{namn}_{fn}.webp', quality=q, method=6)
sp(cm, 'f', 84); sp(nm, 'n', 82)
# ---- skelettet ----
ry, sv = D['rygg'], D['svans']; par, piv, nm_ = [], [], []
def ben(nn, pr, y, z, x=0.): nm_.append(nn); par.append(pr); piv.append([x, y, z]); return len(nm_) - 1
mid = lambda a, b, t=.5: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
ben('rot', -1, *mid(ry[1], ry[2])); ben('bak', 0, *ry[1]); ben('fram', 0, *ry[2]); ben('hals1', 2, *ry[3]); ben('hals2', 3, *ry[4]); ben('huvud', 4, *ry[5])
e0, e1 = D['ora']; ben('oraV', 5, e0[1], e0[2], e0[0]); ben('oraH', 5, e0[1], e0[2], -e0[0]); sv0 = len(nm_)
for i, q in enumerate(sv[:-1]): ben('svans%d' % i, 1 if i == 0 else len(nm_) - 1, *q)
BEN = []
for kn, pr, J in (('f', 2, D['fram']), ('b', 1, D['bak'])):
  for sd, sx in (('V', 1), ('H', -1)):
    q0 = len(nm_); BEN.append(q0)
    for i in range(4): ben(f'{kn}{i}{sd}', pr if i == 0 else len(nm_) - 1, *J[i], sx * D['benx'])
hornb = ben('horn', 5, *h.p(0, .05)[1:]) if D['horn'] else -1; nb = len(nm_)
def kedja(q, J):  # läge längs en bruten linje sedd från sidan: delens nummer plus andel, avstånd, och längd från varje led
  J = np.array(J); best = np.full(len(q), 1e9); s = np.zeros(len(q)); cum = np.r_[0, np.cumsum(np.linalg.norm(np.diff(J, axis=0), axis=1))]
  for i in range(len(J) - 1):
    a, d = J[i], J[i + 1] - J[i]; l2 = (d * d).sum(); t = ((q - a) @ d) / l2; tc = np.clip(t, -9 if i == 0 else 0, 9 if i == len(J) - 2 else 1); dist = np.linalg.norm(q - a - np.clip(t, 0, 1)[:, None] * d, axis=1); m = dist < best; best[m] = dist[m]; s[m] = (cum[i] + tc * math.sqrt(l2))[m]
  return s, best, cum
def delar(s, led, mj):  # mjuka övergångar vid varje led
  W = np.ones((len(s), len(led) + 1))
  for i, (x, b_) in enumerate(zip(led, mj)): u = ss(x - b_, x + b_, s); W[:, i] *= 1 - u; W[:, i + 1:] *= u[:, None]
  return W
def vikter(P, Tn):
  W = np.zeros((len(P), nb)); yz = P[:, 1:]; s, d, cum = kedja(yz, ry); WT = delar(s, cum[1:6], D['mjukt']); ordn = [1, 0, 2, 3, 4, 5]
  # delarna längs ryggen: bak, mitten, fram, hals, hals, huvud
  for i, o in enumerate(ordn): W[:, o] = WT[:, i]
  ss_, ds, cs = kedja(yz, sv); far = ss(-.02, .04, -(yz[:, 1] - sv[0][1]) / 1.) * (yz[:, 0] > D['bak'][1][0] * .5) * (yz[:, 1] < sv[0][1]) if len(sv) > 3 else ss(0, .02, sv[0][1] - yz[:, 1]) * (np.abs(P[:, 0]) < D.get('svb', .022)) * (ds < D.get('svd', .05))
  WS = delar(ss_, cs[1:-1], [(cs[i + 1] - cs[i]) * .35 for i in range(len(cs) - 2)]); W *= (1 - far)[:, None]; W[:, sv0:sv0 + WS.shape[1]] += WS * far[:, None]
  for J, q0, rad in ((D['fram'], BEN[0], D['radf']), (D['bak'], BEN[2], D['radb'])):
    s, d, cum = kedja(yz, J); lb = [(cum[2] - cum[1]) * .16, (cum[2] - cum[1]) * .17, (cum[4] - cum[3]) * .22]; lb[0] *= 1.5; WB = delar(s, cum[1:4], lb)
    y1 = J[1][0]; ov = ss(rad[0] * 1.5, rad[0] * .6, d) * ss(J[0][0] + rad[0] * .6, J[0][0] - rad[0] * .9, yz[:, 0]) * ss(.0, D['benx'] * .55, np.abs(P[:, 0])); ned = (d < rad[1] * 1.6) * ss(y1 + rad[1] * .2, y1 - rad[1] * .9, yz[:, 0]) * (ss(D['benx'] * .35, D['benx'] * .7, np.abs(P[:, 0])) if D.get('lag') else 1); mg = np.maximum(ov * .92, ned); mg *= ((yz[:, 1] - zm) * (J[1][1] - zm) > 0) * (1 - far)
    W *= (1 - mg)[:, None]; W[:, q0:q0 + 4] += WB * mg[:, None]
  ax = e1 - e0; l = np.linalg.norm(ax); ax = ax / l; q = P - e0; tt = q @ ax; dr = np.linalg.norm(q - tt[:, None] * ax, axis=1); m = ss(.02 * l, .22 * l, tt) * (dr < D['orb']); W *= (1 - m)[:, None]; W[:, 6] += m
  A = [set() for _ in P]
  for a, b_, c in Tn: A[a] |= {b_, c}; A[b_] |= {a, c}; A[c] |= {a, b_}
  ii = np.concatenate([[i] * len(a) for i, a in enumerate(A)]).astype(int); jj = np.concatenate([list(a) for a in A]).astype(int); dg = np.bincount(ii, minlength=len(P))[:, None]
  for _ in range(5 if len(P) > 2500 else 2): Wn = np.zeros_like(W); np.add.at(Wn, ii, W[jj]); W = .5 * W + .5 * Wn / np.maximum(dg, 1)
  rigid = W[:, 5] > .5; return W / W.sum(1, keepdims=True)
spegla = list(range(nb)); spegla[6], spegla[7] = 7, 6
for a in (0, 2):
  for i in range(4): spegla[BEN[a] + i], spegla[BEN[a + 1] + i] = BEN[a + 1] + i, BEN[a] + i
def gor(P, N, T, UV, fint):
  W = vikter(P, T); K = {}; out = []; idx = []
  def add(p_, n_, u_, w_, d_):
    key = (*np.round(p_, 5), *np.round(u_, 5), d_)
    if key not in K: K[key] = len(out); out.append((p_, n_, u_, w_, d_))
    return K[key]
  for t_, uv in zip(T, UV):
    idx.append([add(P[i], N[i], uv[j], W[i], 0) for j, i in enumerate(t_)]); m = np.array([-1, 1, 1]); idx.append([add(P[i] * m, N[i] * m, uv[j], W[i][spegla], 0) for j, i in reversed(list(enumerate(t_)))])
  # ögonen: en blank kupol med egen bild
  ex, ey, ez, er = D['oga']; na, nr = (14, 5) if fint else (7, 2)
  for sx in (1, -1):
    rr = []; W5 = np.eye(nb)[5]
    for i in range(nr + 1):
      th = 1.75 * i / nr
      for j in range(na):
        ph = 2 * math.pi * j / na; dl = np.array([math.cos(th), math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph)]); q = np.array([ex, ey, ez]) + er * (dl[0] * V(1, 0, 0) + dl[1] * h.B + dl[2] * h.A); nn = dl[0] * V(1, 0, 0) + dl[1] * h.B + dl[2] * h.A; rad_ = min(1, math.sin(min(th, math.pi / 2)) / .98) * .5 * .96
        uv = np.array([.5 + rad_ * math.sin(ph), .5 + rad_ * math.cos(ph)]) * REM; s_ = np.array([sx, 1, 1]); K[('e', sx, i, j)] = len(out); out.append((q * s_, nn * s_, uv, W5, 1))
    for i in range(nr):
      for j in range(na):
        a, b_, c, d = [K[('e', sx, i + u, (j + v_) % na)] for u, v_ in ((0, 0), (1, 0), (1, 1), (0, 1))]
        for tr in ([a, b_, c], [a, c, d]): idx.append(tr if sx > 0 else tr[::-1])
  # hornen
  for gi, gren in enumerate(D['horn']):
    for sx in (1, -1):
      g_ = np.array(gren); tt = np.linspace(0, len(g_) - 1, (len(g_) - 1) * (3 if fint else 1) + 1); from scipy.interpolate import PchipInterpolator as PI; Q = PI(np.arange(len(g_)), g_)(tt); ns = 8 if fint else 4; tg = np.gradient(Q[:, :3], axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]; base = len(out); lng = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[:, :3], axis=0), axis=1))]; WH = np.eye(nb)[hornb]
      for i in range(len(Q)):
        u_ = np.cross(tg[i], [0, 0, 1.]); u_ /= np.linalg.norm(u_); v_ = np.cross(tg[i], u_)
        for j in range(ns + 1):
          ph = 2 * math.pi * j / ns; nn = u_ * math.cos(ph) + v_ * math.sin(ph); s_ = np.array([sx, 1, 1]); out.append(((Q[i, :3] + u_ * math.cos(ph) * Q[i, 3] + v_ * math.sin(ph) * Q[i, -1]) * s_, nn * s_, np.array([REM + .004 + min(.99, lng[i] / D.get('hornl', .25)) * (1 - REM - .008), (.04 + .92 * j / ns) * REM]), WH, 2))
      for i in range(len(Q) - 1):
        for j in range(ns):
          a = base + i * (ns + 1) + j; q = [[a, a + 1, a + ns + 2], [a, a + ns + 2, a + ns + 1]]
          p_ = [out[z][0] for z in q[0]]; flip = np.cross(p_[1] - p_[0], p_[2] - p_[0]) @ out[a][1] < 0; idx += [z[::-1] if flip else z for z in q]
  return out, np.array(idx)
DEL = [gor(P, N, T, UV, True), gor(*lod, False)]; blob = b''; info = []
allp = np.concatenate([np.array([o[0] for o in d[0]]) for d in DEL]); lo, hi = allp.min(0), allp.max(0)
def lagg(a): global blob; blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += a.tobytes(); return o
for out, idx in DEL:
  p_ = np.array([o[0] for o in out]); W = np.array([o[3] for o in out]); ix4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, ix4, 1); w4 = w4 / w4.sum(1, keepdims=True); q8 = np.round(w4 * 255); q8[:, 0] += 255 - q8.sum(1); ix4[q8 == 0] = 0
  a = {'position': lagg(np.uint16(np.round((p_ - lo) / (hi - lo) * 65535))), 'normal': lagg(np.int8(np.round(np.c_[[o[1] for o in out], np.zeros(len(out))] * 127))), 'uv': lagg(np.uint16(np.round(np.clip([o[2] for o in out], 0, 1) * 65535))), 'ben': lagg(np.uint8(ix4)), 'vikt': lagg(np.uint8(q8)), 'del': lagg(np.uint8([[o[4], 0, 0, 0] for o in out])), 'index': lagg(np.uint16(idx.ravel()))}
  info.append({'n': len(out), 'i': int(idx.size), 'a': a}); print('hörn', len(out), 'trianglar', len(idx))
J = dict(lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), nat=info, namn=nm_, par=par, piv=np.round(piv, 4).tolist(), ben=BEN, svans=sv0, horn=hornb, fram=D['fram'], bak=D['bak'], nos=np.round(h.p(D.get('nos', .19 if namn == 'radjur' else .17), 0), 4).tolist())
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-(len(js) + 4) % 4); open(f'{UT}/{namn}.bin', 'wb').write(struct.pack('<I', len(js)) + js + blob)
for x in (f'{namn}.bin', f'{namn}_f.webp', f'{namn}_n.webp'): print(x, os.path.getsize(f'{UT}/{x}') // 1024, 'kB')
