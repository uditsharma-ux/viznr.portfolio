"""The protagonist: an artist's lay figure with a small display for a face.

Seventeen rigid bones. Every vertex is stored relative to its bone pivot, so the
runtime can pose the figure with plain rotations and no weights.

Materials: 0 porcelain shell, 1 graphite joint, 2 cobalt accent, 3 glass face.
"""
import json
import sys
import numpy as np
from sdf_mesh import *

BONES = ["hips", "spine", "chest", "neck", "head",
         "shoulderL", "elbowL", "handL", "shoulderR", "elbowR", "handR",
         "hipL", "kneeL", "footL", "hipR", "kneeR", "footR"]
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15]
PIVOT = dict(hips=(0, .98, 0), spine=(0, 1.08, 0), chest=(0, 1.20, 0), neck=(0, 1.49, -.005), head=(0, 1.59, 0),
             shoulderL=(.212, 1.415, -.005), elbowL=(.232, 1.125, -.005), handL=(.240, .872, 0),
             hipL=(.098, .93, 0), kneeL=(.104, .50, 0), footL=(.104, .088, -.012))
for k in list(PIVOT):
    if k.endswith("L"):
        x, y, z = PIVOT[k]
        PIVOT[k[:-1] + "R"] = (-x, y, z)

E3 = lambda *a: np.array(a, float)
sh, el, wr = E3(*PIVOT["shoulderL"]), E3(*PIVOT["elbowL"]), E3(*PIVOT["handL"])
hp, kn, an = E3(*PIVOT["hipL"]), E3(*PIVOT["kneeL"]), E3(*PIVOT["footL"])


def head_form(p):
    y = p[..., 1]
    # narrows towards the chin
    k = 1 + .30 * np.clip((1.70 - y) / .13, 0, 1) ** 1.6
    q = p.copy()
    q[..., 0] = q[..., 0] * k
    q[..., 2] = (q[..., 2] - .006) * (1 + .12 * np.clip((1.70 - y) / .13, 0, 1))
    return ellipsoid(q, (0, 1.715, 0), (.104, .140, .122)) / 1.15


def face_window(p):
    q = np.abs(p[..., :2] - E3(0, 1.713)) - (E3(.076, .082) - .05)
    return np.maximum(length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - .05, .02 - p[..., 2])


def head(p):
    return smax(head_form(p), -(face_window(p) - .0045), .003)


def face(p):
    return smax(head_form(p) + .0015, face_window(p), .004)


def neck(p):
    y = p[..., 1]
    return cylinder(p, (0, 1.46, -.005), (0, 1.612, 0), .043, .01) - .0028 * np.sin((y - 1.46) * 2 * np.pi / .021)


def chest_form(p):
    d = ellipsoid(p, (0, 1.365, 0), (.172, .175, .108))
    d = smin(d, capsule(p, (-.12, 1.445, -.008), (.12, 1.445, -.008), .058), .07)
    # pectoral plane and shoulder blades
    d = smin(d, ellipsoid(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1), (.066, 1.385, .058), (.072, .062, .046)), .03)
    d = smax(d, 1.232 - p[..., 1] + .35 * np.abs(p[..., 0]) * 0, .02)
    m = p.copy()
    m[..., 0] = np.abs(m[..., 0])
    return smax(d, -sphere(m, sh, .074), .008)


def mark(p):
    """Inlaid V on the sternum."""
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    d2 = capsule(q * E3(1, 1, 0), (0, 1.352, 0), (.030, 1.402, 0), .0075)
    return smax(np.maximum(np.abs(chest_form(p)) - .0035, d2), .02 - p[..., 2], .002)


def abdomen(p):
    y = p[..., 1]
    return ellipsoid(p, (0, 1.150, .002), (.112, .108, .082)) - .003 * np.sin((y - 1.06) * 2 * np.pi / .030)


def pelvis(p):
    m = p.copy()
    m[..., 0] = np.abs(m[..., 0])
    d = smin(ellipsoid(p, (0, 1.012, 0), (.148, .078, .098)), ellipsoid(p, (0, .945, .002), (.082, .088, .080)), .05)
    d = smax(d, p[..., 1] - 1.062, .014)
    return smax(d, -sphere(m, hp + E3(.012, -.012, 0), .084), .008)


def upper_arm(p):
    d = smin(capsule(p, sh + E3(.006, -.055, 0), el + E3(0, .055, 0), .050, .039), ellipsoid(p, sh + E3(.010, -.10, .004), (.053, .082, .054)), .03)
    return smax(smax(d, -sphere(p, sh, .067), .006), -sphere(p, el, .047), .006)


def forearm(p):
    d = smin(capsule(p, el + E3(0, -.045, 0), wr + E3(0, .038, 0), .040, .0275), ellipsoid(p, el + E3(.002, -.085, 0), (.0425, .080, .044)), .03)
    return smax(smax(d, -sphere(p, el, .047), .006), -sphere(p, wr, .031), .005)


def hand(p):
    c = wr
    d = round_box(p, c + E3(-.001, -.058, .002), (.0165, .040, .037), .0155)
    d = smin(d, capsule(p, c + E3(0, -.02, 0), c + E3(0, -.05, 0), .021), .02)
    for z, ln, r in ((.029, .068, .0098), (.0095, .078, .0102), (-.0105, .072, .0098), (-.0285, .056, .0088)):
        a = c + E3(0, -.090, z)
        b = a + E3(-.004, -ln * .52, z * .06)
        e = b + E3(-.013, -ln * .48, 0)
        d = smin(d, np.minimum(capsule(p, a, b, r), capsule(p, b, e, r, r * .86)), .006)
    t0, t1, t2 = c + E3(-.004, -.034, .026), c + E3(-.010, -.066, .054), c + E3(-.017, -.098, .060)
    return smin(d, np.minimum(capsule(p, t0, t1, .0128, .0115), capsule(p, t1, t2, .0115, .0098)), .010)


def thigh(p):
    d = smin(capsule(p, hp + E3(.006, -.075, 0), kn + E3(0, .070, 0), .078, .052), ellipsoid(p, hp + E3(.012, -.13, .010), (.083, .14, .084)), .05)
    return smax(smax(d, -sphere(p, hp, .080), .008), -sphere(p, kn, .058), .007)


def shin(p):
    d = smin(capsule(p, kn + E3(0, -.060, 0), an + E3(0, .055, .004), .047, .032), ellipsoid(p, kn + E3(.003, -.135, -.016), (.052, .098, .054)), .04)
    return smax(smax(d, -sphere(p, kn, .058), .007), -sphere(p, an, .040), .006)


def kneecap(p):
    return smax(ellipsoid(p, kn + E3(0, -.002, .030), (.036, .046, .030)), -sphere(p, kn, .050), .004)


def foot_form(p):
    d = smin(ellipsoid(p, an + E3(0, -.030, -.012), (.041, .058, .050)), ellipsoid(p, an + E3(.004, -.058, .085), (.046, .042, .088)), .045)
    return smax(d, -(p[..., 1] - .006), .006)


def foot(p):
    return smax(smax(foot_form(p), .021 - p[..., 1], .003), -sphere(p, an, .040), .006)


def sole(p):
    return smax(foot_form(p) - .003, p[..., 1] - .018, .003)


def mirror(f):
    return lambda p: f(p * E3(-1, 1, 1))


PARTS = [("hips", 0, pelvis, 1), ("spine", 1, abdomen, 1), ("chest", 0, chest_form, 1), ("chest", 2, mark, .42), ("neck", 1, neck, .7),
         ("head", 0, head, .72), ("head", 3, face, .8)]
for side, w in (("L", lambda f: f), ("R", mirror)):
    PARTS += [("shoulder" + side, 2, w(lambda p: sphere(p, sh, .062)), 1), ("shoulder" + side, 0, w(upper_arm), .9),
              ("elbow" + side, 1, w(lambda p: sphere(p, el, .042)), .9), ("elbow" + side, 0, w(forearm), .85),
              ("hand" + side, 1, w(lambda p: sphere(p, wr, .0268)), .75), ("hand" + side, 0, w(hand), .5),
              ("hip" + side, 2, w(lambda p: sphere(p, hp, .075)), 1), ("hip" + side, 0, w(thigh), 1.05),
              ("knee" + side, 1, w(lambda p: sphere(p, kn, .052)), .95), ("knee" + side, 0, w(shin), .95),
              ("knee" + side, 0, w(kneecap), .7), ("foot" + side, 1, w(lambda p: sphere(p, an, .035)), .85),
              ("foot" + side, 0, w(foot), .8), ("foot" + side, 2, w(sole), .8)]

LO, HI = E3(-.36, -.03, -.17), E3(.36, 1.90, .20)


def bounds(f):
    ax = [np.arange(LO[i], HI[i], .02) for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
    P = P[f(P) < .018]
    return P.min(0) - .025, P.max(0) + .025


BOX = [bounds(f) for _, _, f, _ in PARTS]


def everything(p):
    d = np.full(len(p), 9.)
    for (_, _, f, _), (lo, hi) in zip(PARTS, BOX):
        near = ((p > lo - .1) & (p < hi + .1)).all(-1)
        if near.any():
            d[near] = np.minimum(d[near], f(p[near]))
    return d


for name, base in (("figure", .0088), ("figure-lite", .0150)):
    out = []
    for (bone, mat, f, k), (lo, hi) in zip(PARTS, BOX):
        V, N, T = surface_nets(f, lo, hi, base * k)
        ao = occlusion(everything, V, N, .10)
        out.append(dict(V=V - E3(*PIVOT[bone]), N=N, T=T, ao=ao, bone=BONES.index(bone), mat=mat))
    write(f"{sys.argv[1]}/{name}.bin", out)

rig = dict(bones=BONES, parent=PARENT, pivot=[list(PIVOT[b]) for b in BONES])
json.dump(rig, open(f"{sys.argv[1]}/figure-rig.json", "w"))
