"""The character: a small, sturdy figure in a ceramic shell, built around one letter.

The V of the name is in the construction, not printed on it. It is the parting
line over the crown, the neckline of the shell and the notch in each boot. The
visor wraps far enough round the head for the eyes to look sideways.

Seventeen rigid bones, the same set the animation has always used. Every vertex
is stored relative to its bone pivot, so the runtime needs no weights.

Materials: 0 ceramic shell, 1 graphite rubber, 2 cobalt metal, 3 visor, 4 lamp.
"""
import json
import sys
from multiprocessing import Pool
import numpy as np
from sdf_mesh import *

BONES = ["hips", "spine", "chest", "neck", "head",
         "shoulderL", "elbowL", "handL", "shoulderR", "elbowR", "handR",
         "hipL", "kneeL", "footL", "hipR", "kneeR", "footR"]
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15]
PIVOT = dict(hips=(0, .880, 0), spine=(0, .965, 0), chest=(0, 1.065, 0), neck=(0, 1.352, -.006), head=(0, 1.418, 0),
             shoulderL=(.186, 1.296, -.006), elbowL=(.219, 1.050, -.006), handL=(.240, .826, 0),
             hipL=(.088, .838, 0), kneeL=(.100, .470, 0), footL=(.106, .118, -.012))
for k in list(PIVOT):
    if k.endswith("L"):
        x, y, z = PIVOT[k]
        PIVOT[k[:-1] + "R"] = (-x, y, z)

E3 = lambda *a: np.array(a, float)
sh, el, wr = E3(*PIVOT["shoulderL"]), E3(*PIVOT["elbowL"]), E3(*PIVOT["handL"])
hp, kn, an = E3(*PIVOT["hipL"]), E3(*PIVOT["kneeL"]), E3(*PIVOT["footL"])
HEAD_Y = 1.622


def fold(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


# ------------------------------------------------------------------ head
def head_form(p):
    y = p[..., 1]
    jaw = np.clip((1.600 - y) / .14, 0, 1) ** 1.5
    crown = np.clip((y - 1.70) / .1, 0, 1) ** 2
    q = p - E3(0, HEAD_Y, 0)
    q[..., 0] = q[..., 0] * (1 + .24 * jaw + .05 * crown)
    q[..., 2] = (q[..., 2] + .004) * (1 + .15 * jaw)
    return round_box(q, (0, 0, 0), (.170, .168, .160), .138) / 1.2


def window(p):
    """The visor's outline, measured along the curve of the face."""
    u = np.arctan2(p[..., 0], p[..., 2] + .02) * .155
    v = p[..., 1] - 1.612
    q = np.stack([np.abs(u), np.abs(v)], -1) - (E3(.146, .068) - .062)
    return np.maximum(length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - .062, -.03 - p[..., 2])


def parting(p):
    """A V over the forehead that runs back across the crown and closes behind."""
    a = np.degrees(np.arctan2(p[..., 2], p[..., 1] - HEAD_Y))  # 90 is forward, 0 is up
    w = np.interp(a, [-126, -108, -60, 0, 24, 62], [-.014, .012, .023, .046, .050, -.005])
    return (np.abs(p[..., 0]) - w) * .92


def head(p):
    f = head_form(p)
    d = smax(f, -(window(p) - .0055), .008)
    groove = np.maximum(parting(p), -(f + .010))
    return smax(d, -groove, .0075)


def crest(p):
    return smax(head_form(p) + .0048, parting(p) - .004, .005)


def face(p):
    return smax(head_form(p) + .0060, window(p) - .013, .005)


def ear(p):
    q = fold(p)
    return cylinder(q, (.155, 1.612, -.022), (.1795, 1.612, -.022), .050, .009)


def ear_cap(p):
    q = fold(p)
    d = cylinder(q, (.160, 1.612, -.022), (.1860, 1.612, -.022), .034, .007)
    return smax(d, -ellipsoid(q, (.196, 1.612, -.022), (.014, .022, .022)), .005)


def neck(p):
    y = p[..., 1]
    return cylinder(p, (0, 1.31, -.006), (0, 1.478, 0), .060, .01) - .0034 * np.sin((y - 1.31) * 2 * np.pi / .023)


# ------------------------------------------------------------------ torso
def chest_form(p):
    q = fold(p)
    d = ellipsoid(p, (0, 1.232, .004), (.158, .182, .114))
    d = smin(d, capsule(q, (0, 1.306, -.010), (.128, 1.298, -.008), .064, .056), .075)
    d = smax(d, 1.092 - p[..., 1], .022)
    return smax(d, -sphere(q, sh, .062), .010)


def neckline(p):
    t = .60
    return (np.abs(p[..., 0]) - (p[..., 1] - 1.176) * t) / np.sqrt(1 + t * t)


def chest(p):
    f = chest_form(p)
    cut = np.maximum(np.maximum(neckline(p), .012 - p[..., 2]), -(f + .0125))
    return smax(f, -cut, .0085)


def lining(p):
    return smax(chest_form(p) + .0105, np.maximum(neckline(p) - .004, .008 - p[..., 2]), .005)


def piping(p):
    f = chest_form(p)
    d = np.hypot(f + .0010, neckline(p) + .0015) - .0058
    return smax(d, np.maximum(.016 - p[..., 2], p[..., 1] - 1.352), .004)


def lamp(p):
    c = E3(0, 1.150, .1105)
    return smax(cylinder(p, c - E3(0, 0, .02), c + E3(0, 0, .0045), .0125, .003), .06 - p[..., 2], .002)


def abdomen(p):
    y = p[..., 1]
    return ellipsoid(p, (0, 1.022, .002), (.104, .112, .078)) - .0034 * np.sin((y - .94) * 2 * np.pi / .031)


def pelvis(p):
    q = fold(p)
    d = smin(ellipsoid(p, (0, .910, 0), (.142, .078, .100)), ellipsoid(p, (0, .842, .002), (.066, .076, .078)), .05)
    d = smax(d, p[..., 1] - .960, .016)
    return smax(d, -ellipsoid(q, hp + E3(.016, -.012, 0), (.080, .084, .092)), .010)


# ------------------------------------------------------------------ limbs
def upper_arm(p):
    cap = ellipsoid(p, sh + E3(.010, -.004, 0), (.066, .070, .066))
    d = smin(cap, capsule(p, sh + E3(.010, -.05, 0), el + E3(-.001, .052, 0), .048, .036), .035)
    # the cap is a shell over the joint, open towards the body
    d = smax(d, -(p[..., 0] - (sh[0] - .016)), .018)
    return smax(smax(d, -sphere(p, sh, .049), .010), -sphere(p, el, .045), .008)


def forearm(p):
    d = smin(capsule(p, el + E3(0, -.045, 0), wr + E3(-.001, .040, 0), .0375, .0465), ellipsoid(p, el + E3(.002, -.075, 0), (.042, .070, .043)), .03)
    ax = (wr - el) / length(wr - el)
    d = smax(d, (p - (wr + E3(0, .030, 0))) @ ax, .007)
    return smax(smax(d, -sphere(p, el, .045), .006), -sphere(p, wr + E3(0, .006, 0), .034), .005)


def cuff(p):
    ax = (wr - el) / length(wr - el)
    t = (p - (wr + E3(0, .048, 0))) @ ax
    r = length(p - wr - ((p - wr) @ ax)[..., None] * ax)
    return np.hypot(r - .0462, t) - .0042


def hand(p):
    k = 1.16
    c = wr
    q = (p - c) / k + c
    d = round_box(q, c + E3(-.001, -.056, .002), (.0175, .040, .038), .0165)
    d = smin(d, capsule(q, c + E3(0, -.018, 0), c + E3(0, -.05, 0), .021), .02)
    for z, ln, r in ((.0285, .060, .0112), (.0092, .070, .0116), (-.0105, .065, .0112), (-.0285, .050, .0100)):
        a = c + E3(0, -.088, z)
        b = a + E3(-.004, -ln * .52, z * .06)
        e = b + E3(-.013, -ln * .48, 0)
        d = smin(d, np.minimum(capsule(q, a, b, r), capsule(q, b, e, r, r * .92)), .006)
    t0, t1, t2 = c + E3(-.004, -.032, .026), c + E3(-.010, -.062, .056), c + E3(-.017, -.092, .062)
    return k * smin(d, np.minimum(capsule(q, t0, t1, .0140, .0128), capsule(q, t1, t2, .0128, .0112)), .010)


def thigh(p):
    # cut like a trouser leg: it rides over the joint on the outside
    cap = ellipsoid(p, hp + E3(.012, -.014, 0), (.068, .076, .080))
    d = smin(cap, capsule(p, hp + E3(.008, -.075, .002), kn + E3(0, .060, 0), .066, .050), .05)
    d = smax(d, -(p[..., 0] - .014), .020)
    return smax(smax(d, -sphere(p, hp, .050), .012), -sphere(p, kn, .056), .009)


def shin(p):
    d = smin(capsule(p, kn + E3(0, -.055, 0), an + E3(0, .070, .000), .045, .056), ellipsoid(p, kn + E3(.002, -.120, -.012), (.050, .085, .052)), .04)
    d = smax(d, (an[1] + .062) - p[..., 1], .010)
    return smax(d, -sphere(p, kn, .0545), .008)


def boot_form(p):
    c = an
    d = smin(cylinder(p, c + E3(0, -.05, 0), c + E3(0, .052, 0), .064, .022), ellipsoid(p, c + E3(.003, -.064, .070), (.066, .066, .114)), .05)
    d = smin(d, ellipsoid(p, c + E3(0, -.072, -.022), (.056, .055, .060)), .03)
    return smax(d, -p[..., 1], .004)


def boot(p):
    f = boot_form(p)
    # the V again, let into the tongue
    v = (np.abs(p[..., 0] - an[0]) - (p[..., 1] - (an[1] - .002)) * .55) * .88
    cut = np.maximum(np.maximum(v, an[2] + .02 - p[..., 2]), -(f + .008))
    return smax(smax(smax(f, .036 - p[..., 1], .006), -cut, .008), -sphere(p, an + E3(0, .03, 0), .036), .006)


def tongue(p):
    v = (np.abs(p[..., 0] - an[0]) - (p[..., 1] - (an[1] - .002)) * .55) * .88
    return smax(boot_form(p) + .0060, np.maximum(v - .004, an[2] + .016 - p[..., 2]), .005)


def sole(p):
    d = smax(boot_form(p) - .0060, p[..., 1] - .031, .005)
    return smax(d, -(p[..., 1] - .002), .004)


def ankle_ring(p):
    r = np.hypot(p[..., 0] - an[0], p[..., 2] - an[2])
    return smax(np.abs(r - .044) - .008, np.abs(p[..., 1] - (an[1] + .056)) - .014, .004)


class Mirror:
    def __init__(self, f):
        self.f = f

    def __call__(self, p):
        return self.f(p * E3(-1, 1, 1))


class Ball:
    def __init__(self, c, r):
        self.c, self.r = c, r

    def __call__(self, p):
        return sphere(p, self.c, self.r)


PARTS = [("hips", 0, pelvis, 1), ("spine", 1, abdomen, .9), ("chest", 0, chest, .60), ("chest", 1, lining, .8), ("chest", 2, piping, .32), ("chest", 4, lamp, .34),
         ("neck", 1, neck, .7), ("head", 0, head, .52), ("head", 2, crest, .55), ("head", 3, face, .7), ("head", 2, ear, .62), ("head", 0, ear_cap, .5)]
for side in "LR":
    w = (lambda f: f) if side == "L" else Mirror
    PARTS += [("shoulder" + side, 1, w(Ball(sh, .0465)), 1), ("shoulder" + side, 0, w(upper_arm), .78),
              ("elbow" + side, 1, w(Ball(el, .0405)), .9), ("elbow" + side, 0, w(forearm), .85), ("elbow" + side, 2, w(cuff), .42),
              ("hand" + side, 1, w(Ball(wr + E3(0, .006, 0), .0295)), .75), ("hand" + side, 0, w(hand), .55),
              ("hip" + side, 1, w(Ball(hp, .0475)), .9), ("hip" + side, 0, w(thigh), .92),
              ("knee" + side, 1, w(Ball(kn, .0505)), .95), ("knee" + side, 0, w(shin), .82),
              ("foot" + side, 1, w(ankle_ring), .8), ("foot" + side, 0, w(boot), .64), ("foot" + side, 1, w(tongue), .75), ("foot" + side, 2, w(sole), .75)]

LO, HI = E3(-.38, -.03, -.20), E3(.38, 1.90, .22)


def bounds(f):
    ax = [np.arange(LO[i], HI[i], .016) for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
    P = P[f(P) < .016]
    return P.min(0) - .022, P.max(0) + .022


BOX = None


def init(boxes):
    global BOX
    BOX = boxes


def everything(p):
    d = np.full(len(p), 9.)
    for (_, _, f, _), (lo, hi) in zip(PARTS, BOX):
        near = ((p > lo - .1) & (p < hi + .1)).all(-1)
        if near.any():
            d[near] = np.minimum(d[near], f(p[near]))
    return d


def box_of(i):
    return bounds(PARTS[i][2])


def part(job):
    i, base = job
    bone, mat, f, k = PARTS[i]
    lo, hi = BOX[i]
    V, N, T = surface_nets(f, lo, hi, base * k)
    ao = occlusion(everything, V, N, .10)
    return dict(V=V - E3(*PIVOT[bone]), N=N, T=T, ao=ao, bone=BONES.index(bone), mat=mat)


if __name__ == "__main__":
    with Pool(4) as pool:
        boxes = pool.map(box_of, range(len(PARTS)), chunksize=1)
    with Pool(4, init, (boxes,)) as pool:
        for name, base in (("figure", .0125), ("figure-lite", .0200)):
            write(f"{sys.argv[1]}/{name}.bin", pool.map(part, [(i, base) for i in range(len(PARTS))], chunksize=1))
    rig = dict(bones=BONES, parent=PARENT, pivot=[list(PIVOT[b]) for b in BONES])
    json.dump(rig, open(f"{sys.argv[1]}/figure-rig.json", "w"))
