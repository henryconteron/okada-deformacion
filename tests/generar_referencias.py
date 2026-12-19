"""Genera tests/referencias.json: desplazamientos de superficie de fallas
rectangulares calculados con dos códigos independientes:
  - pyrocko.modelling.okada (traducción en C de DC3D, Okada 1992)
  - cutde (dislocaciones triangulares en semiespacio, Nikkhoo y Walter 2015),
    con el rectángulo partido en dos triángulos.
Uso: python tests/generar_referencias.py tests/referencias.json
Necesita numpy, pyrocko y cutde (pip install pyrocko cutde).
"""
import sys, json, math
import numpy as np
from pyrocko.modelling import okada
import cutde.halfspace as hs

def corners(e0, n0, ztop, strike, dip, L, W):
    s = math.radians(strike); d = math.radians(dip)
    ue = np.array([math.sin(s), math.cos(s)]); ub = np.array([math.cos(s), -math.sin(s)])
    h = W * math.cos(d); z1 = ztop + W * math.sin(d)
    a = np.array([e0, n0]) - ue * L / 2; b = np.array([e0, n0]) + ue * L / 2
    return [(a[0], a[1], -ztop), (b[0], b[1], -ztop),
            (b[0] + ub[0] * h, b[1] + ub[1] * h, -z1), (a[0] + ub[0] * h, a[1] + ub[1] * h, -z1)]

rng = np.random.default_rng(20161604)
casos = []
nu = 0.25
for i in range(60):
    strike = float(rng.uniform(0, 360))
    dip = float(rng.choice([90.0, float(rng.uniform(5, 89))])) if i % 5 else 90.0 if i % 10 == 0 else float(rng.uniform(5, 89))
    L = float(rng.uniform(2, 120)); W = float(rng.uniform(2, 60))
    ztop = 0.0 if i % 4 == 0 else float(rng.uniform(0.5, 25))
    rake = float(rng.uniform(-180, 180)); slip = float(rng.uniform(0.1, 8))
    ap = float(rng.uniform(0, 2)) if i % 3 == 0 else 0.0
    f = dict(e0=float(rng.uniform(-10, 10)), n0=float(rng.uniform(-10, 10)), ztop=ztop,
             rumbo=strike, buz=dip, L=L, W=W, rake=rake, slip=slip, apertura=ap)
    escala = max(L, W)
    pts = []
    while len(pts) < 25:
        r = escala * float(rng.choice([0.3, 1, 3])) * float(rng.uniform(0, 1))
        az = float(rng.uniform(0, 2 * math.pi))
        e = f['e0'] + r * math.sin(az); n = f['n0'] + r * math.cos(az)
        if ztop == 0.0:
            # lejos de la traza (al menos 0.5 % del tamaño)
            s = math.radians(strike)
            de, dn = e - f['e0'], n - f['n0']
            along = de * math.sin(s) + dn * math.cos(s); perp = de * math.cos(s) - dn * math.sin(s)
            if abs(perp) < 0.005 * escala and abs(along) < L / 2 + 0.005 * escala: continue
        pts.append((e, n))
    pts = np.array(pts)
    U1 = slip * math.cos(math.radians(rake)); U2 = slip * math.sin(math.radians(rake))
    # pyrocko: referencia = punto medio del borde superior
    src = np.array([[f['n0'], f['e0'], ztop, strike, dip, -L / 2, L / 2, -W, 0.0]])
    rec = np.column_stack([pts[:, 1], pts[:, 0], np.zeros(len(pts))])
    lam = 1.0; mu = lam * (1 - 2 * nu) / (2 * nu)
    rp = okada.okada_ext.okada(src, np.array([[U1, U2, ap]]), rec, lam, mu, nthreads=1, rotate_sdn=0)
    up = np.column_stack([rp[:, 1], rp[:, 0], -rp[:, 2]])          # E, N, U
    c = corners(f['e0'], f['n0'], ztop, strike, dip, L, W)
    tris = np.array([[c[0], c[2], c[1]], [c[0], c[3], c[2]]])
    obs = np.column_stack([pts, np.zeros(len(pts))])
    M = hs.disp_matrix(obs, tris, nu)
    sl = np.array([U1, U2, ap])
    uc = np.einsum('ijkl,l->ij', M, sl)
    casos.append(dict(falla=f, nu=nu, puntos=pts.round(6).tolist(),
                      dc3d=up.tolist(), tde=uc.tolist()))

json.dump(dict(
    descripcion="Desplazamientos de superficie (E, N, U en m) calculados con pyrocko (DC3D, Okada 1992) y cutde (Nikkhoo y Walter 2015). Generado con scripts/generar_referencias.py.",
    casos=casos), open(sys.argv[1], 'w'))
d = np.array([np.abs(np.array(c['dc3d']) - np.array(c['tde'])).max() / max(1e-9, np.abs(np.array(c['dc3d'])).max()) for c in casos])
print('casos', len(casos), 'dif. máx DC3D vs TDE (relativa al máximo del caso):', d.max())
