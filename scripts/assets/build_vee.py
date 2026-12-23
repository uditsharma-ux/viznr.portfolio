"""The signature object: a V crossed with an inverted V, four bored arms."""
import sys
import numpy as np
from sdf_mesh import *

HALF = np.radians(43)
S, C = np.sin(HALF), np.cos(HALF)
ARMS = [((S, C, 0), (C, -S, 0)), ((-S, C, 0), (C, S, 0)), ((0, -C, S), (0, S, C)), ((0, -C, -S), (0, S, -C))]
L, W = 1.0, .275


def vee(p):
    d = None
    bores = None
    for a, u in ARMS:
        a, u = np.array(a), np.array(u)
        v = np.cross(a, u)
        q = np.stack([p @ a, p @ u, p @ v], -1)
        # Slight taper towards the end gives the arm a cast, not extruded, look.
        w = W * (1.02 - .07 * np.clip(q[..., 0], 0, 1))
        k = np.abs(q[..., 1:])
        # super-ellipse section
        sec = (k[..., 0] ** 3.4 + k[..., 1] ** 3.4 + 1e-9) ** (1 / 3.4) - w
        cap = np.maximum(q[..., 0] - L, -q[..., 0] - .02)
        arm = smax(sec, cap, .055)
        bore = np.maximum(np.hypot(q[..., 1], q[..., 2]) - .112, .62 - q[..., 0])
        d = arm if d is None else smin(d, arm, .13)
        bores = bore if bores is None else np.minimum(bores, bore)
    # The rim is rounded over more than one grid cell, or it would look chewed.
    return smax(d, -bores, .085)


for name, h in (("vee", .031), ("vee-lite", .055)):
    B = 1.02
    V, N, T = surface_nets(vee, (-B, -B, -B), (B, B, B), h)
    write(f"{sys.argv[1]}/{name}.bin", [dict(V=V, N=N, T=T, ao=occlusion(vee, V, N, .35))])
