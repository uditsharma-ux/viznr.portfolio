"""Signed-distance modelling and meshing used for every solid object on the site.

The models are described as distance functions, polygonised with naive surface
nets, snapped back onto the exact surface with Newton steps and written in a
small quantised binary format (see src/engine/gl/mesh.ts for the reader).

Only numpy is required.
"""
import struct
import numpy as np


# ---------------------------------------------------------------- primitives
def length(p):
    return np.sqrt((p * p).sum(-1))


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def sphere(p, c, r):
    return length(p - np.asarray(c)) - r


def ellipsoid(p, c, r):
    q = p - np.asarray(c)
    r = np.asarray(r, float)
    k0 = length(q / r)
    k1 = np.maximum(length(q / (r * r)), 1e-6)
    return k0 * (k0 - 1) / k1


def round_box(p, c, half, r):
    q = np.abs(p - np.asarray(c)) - (np.asarray(half) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def capsule(p, a, b, ra, rb=None):
    """Capsule with a linearly varying radius (good enough as a distance bound)."""
    rb = ra if rb is None else rb
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba = b - a
    h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return length(p - a - h[..., None] * ba) - (ra + (rb - ra) * h)


def cylinder(p, a, b, r, bevel=0.0):
    a, b = np.asarray(a, float), np.asarray(b, float)
    ax = b - a
    L = np.sqrt(ax @ ax)
    ax = ax / L
    q = p - (a + b) / 2
    t = q @ ax
    rad = length(q - t[..., None] * ax)
    dx = rad - (r - bevel)
    dy = np.abs(t) - (L / 2 - bevel)
    return np.minimum(np.maximum(dx, dy), 0) + np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) - bevel


# ------------------------------------------------------------------- meshing
def gradient(f, p, e=1e-3):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float)
    g = sum(ki * f(p + ki * e)[:, None] for ki in k)
    return g / np.maximum(length(g)[:, None], 1e-9)


def surface_nets(f, lo, hi, h):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    d = f(P.reshape(-1, 3)).reshape(n)
    s = d < 0
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    c = n - 1
    cut = lambda a, o: a[o[0]:o[0] + c[0], o[1]:o[1] + c[1], o[2]:o[2] + c[2]]
    cnt = sum(cut(s, o).astype(int) for o in corners)
    active = (cnt > 0) & (cnt < 8)
    acc = np.zeros((*c, 3))
    w = np.zeros(c)
    for i, a in enumerate(corners):
        for b in corners[i + 1:]:
            if sum(abs(x - y) for x, y in zip(a, b)) != 1:
                continue
            da, db = cut(d, a), cut(d, b)
            cross = (da < 0) != (db < 0)
            t = np.where(cross, da / np.where(da == db, 1, da - db), 0)
            acc += cross[..., None] * (np.array(a) + t[..., None] * (np.array(b) - np.array(a)))
            w += cross
    idx = -np.ones(c, int)
    cells = np.argwhere(active)
    idx[active] = np.arange(len(cells))
    V = lo + h * (cells + acc[active] / w[active][:, None])
    quads = []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        sl = [slice(None)] * 3
        sl2 = list(sl)
        sl[axis] = slice(0, -1)
        sl2[axis] = slice(1, None)
        s0, s1 = s[tuple(sl)], s[tuple(sl2)]
        e = np.argwhere(s0 != s1)
        e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < c[u]) & (e[:, v] < c[v])]
        flip = s0[tuple(e.T)]
        eu, ev = np.zeros(3, int), np.zeros(3, int)
        eu[u] = 1
        ev[v] = 1
        g = lambda q: idx[tuple(q.T)]
        q = np.stack([g(e - eu - ev), g(e - ev), g(e), g(e - eu)], -1)
        q[~flip] = q[~flip][:, ::-1]
        quads.append(q)
    Q = np.concatenate(quads)
    Q = Q[(Q >= 0).all(1)]
    # Snap onto the exact surface. Steps are clamped to stay inside the cell.
    for _ in range(4):
        N = gradient(f, V)
        V = V - N * np.clip(f(V), -h * .5, h * .5)[:, None]
    N = gradient(f, V, h * .3)  # normals at grid scale, so small creases do not sparkle
    a = length(V[Q[:, 0]] - V[Q[:, 2]])
    b = length(V[Q[:, 1]] - V[Q[:, 3]])
    T = np.where((a <= b)[:, None], Q[:, [0, 1, 2, 0, 2, 3]], Q[:, [0, 1, 3, 1, 2, 3]]).reshape(-1, 3)
    return V, N, T


def occlusion(f, V, N, reach):
    """Five-tap distance-field ambient occlusion."""
    occ = np.zeros(len(V))
    k = 1.0
    for i in range(1, 6):
        t = reach * i / 5
        occ += k * np.clip(t - f(V + N * t), 0, None)
        k *= .72
    return np.clip(1 - 1.35 * occ / reach, 0, 1)


# -------------------------------------------------------------------- export
def write(path, parts):
    """parts: list of dicts with V, N, T, ao, bone, mat."""
    V = np.concatenate([p["V"] for p in parts])
    N = np.concatenate([p["N"] for p in parts])
    ao = np.concatenate([p["ao"] for p in parts])
    tag = np.concatenate([np.tile([p.get("bone", 0), p.get("mat", 0)], (len(p["V"]), 1)) for p in parts])
    off, tris = 0, []
    for p in parts:
        tris.append(p["T"] + off)
        off += len(p["V"])
    T = np.concatenate(tris)
    lo, hi = V.min(0), V.max(0)
    size = (hi - lo).max()
    q = np.round((V - lo) / size * 65535).astype("<u2")
    nq = np.round(N * 127).astype("i1")
    aq = np.round(ao * 255).astype("u1")
    wide = len(V) > 65535
    with open(path, "wb") as fh:
        fh.write(b"VZM1")
        fh.write(struct.pack("<III4f", len(V), T.size, int(wide), *lo, size))
        rec = np.zeros(len(V), dtype=[("p", "<u2", 3), ("t", "u1", 2), ("n", "i1", 3), ("a", "u1")])
        rec["p"], rec["t"], rec["n"], rec["a"] = q, tag, nq, aq
        fh.write(rec.tobytes())
        fh.write(T.astype("<u4" if wide else "<u2").tobytes())
    print(f"{path}: {len(V)} vertices, {len(T)} triangles")
