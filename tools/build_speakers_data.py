"""Make speakers/speakers-data.js, the 3D model that speakers.html loads.

It starts from the model the page carried at design step 7e (inside the old one-file speakers.html) and brings the
two speakers to step 8c of the speaker design:
  - the shell and the baffle are made again from the design's CAD script (gasket grooves, recesses 6.5 mm deep);
  - the three printed driver gaskets are added (woofer ring, radiator ring, flat waveguide gasket);
  - the woofers, the radiators and their screws move 0.5 mm, onto the recess floors.
Nothing in the centre module changed between the two steps, so its parts are carried over as they were.

Needs Python with cadquery, shapely and numpy, and a checkout of the speaker design's CAD scripts:

    python tools/build_speakers_data.py OLD_SPEAKERS_HTML PATH_TO_SPEAKER_DESIGN speakers/speakers-data.js

OLD_SPEAKERS_HTML is the page as it was before this change:  git show 49e18de:speakers.html > old.html

Frames. A mesh is stored in the CAD frame (x across, y up, z back; millimetres), its positions as 16-bit numbers
inside its own box. Each copy of a part has a 3 x 4 placement into the page frame (X = -x, Y = z, Z = y) and a
pull-apart shift in the page frame. The left speaker is the right one mirrored.
"""
import base64, json, math, sys
import numpy as np

STEP = "8c"
RIGHT = [-1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0]      # CAD -> page, right-hand speaker
LEFT = [1.0, 0.0, 0.0, -600.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0]     # the same mesh mirrored: left-hand speaker
GASKET_COLOUR = [0.851, 0.541, 0.153]      # not the filament's colour (black): chosen so the thin rings can be seen


def old_data(path):
    for line in open(path, encoding="utf-8"):
        if line.startswith("const DATA = "):
            return json.loads(line[len("const DATA = "):].rstrip().rstrip(";"))
    raise SystemExit("no DATA line in " + path)


def triangles(wp, tol, ang):
    out = []
    for sh in wp.vals():
        v, t = sh.tessellate(tol, ang)
        if len(t):
            out.append(np.array([[p.x, p.y, p.z] for p in v])[np.array(t)])
    return np.concatenate(out)


def pack(tris, crease_deg=32.0):
    """Triangles (N, 3, 3) -> the page's mesh record. Corners that share a place and nearly a direction share a
    vertex with an averaged normal, so curved faces shade smoothly and edges stay sharp."""
    n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    area = np.linalg.norm(n, axis=1)
    keep = area > 1e-9
    tris, n, area = tris[keep], n[keep], area[keep]
    unit = n / area[:, None]
    lo, hi = tris.reshape(-1, 3).min(0), tris.reshape(-1, 3).max(0)
    c, h = (lo + hi) / 2, np.maximum((hi - lo) / 2, 1e-6)
    q = np.round((tris - c) / h * 32767).astype(np.int32)              # (N, 3, 3) quantised corners
    cos_c = math.cos(math.radians(crease_deg))
    groups = {}                                                         # place -> list of [normal sum, index]
    verts, norms, idx = [], [], np.zeros((len(tris), 3), np.int64)
    for ti in range(len(tris)):
        for k in range(3):
            key = (int(q[ti, k, 0]), int(q[ti, k, 1]), int(q[ti, k, 2]))
            for g in groups.setdefault(key, []):
                s = g[0]
                if float(s @ unit[ti]) / (np.linalg.norm(s) + 1e-12) >= cos_c:
                    g[0] = s + n[ti]; idx[ti, k] = g[1]; break
            else:
                groups[key].append([n[ti].copy(), len(verts)]); idx[ti, k] = len(verts); verts.append(key)
    norms = np.zeros((len(verts), 3))
    for gl in groups.values():
        for s, i in gl:
            norms[i] = s / (np.linalg.norm(s) + 1e-12)
    v = np.array(verts, "<i2")
    m = np.zeros((len(verts), 4), "i1"); m[:, :3] = np.round(norms * 127)
    wide = len(verts) > 65535
    t = idx.astype("<u4" if wide else "<u2")
    b = lambda a: base64.b64encode(a.tobytes()).decode()
    return {"v": b(v), "m": b(m), "t": b(t), "w": 4 if wide else 2,
            "c": [round(float(x), 5) for x in c], "h": [round(float(x), 5) for x in h]}


def main(old_html, design, out_js):
    sys.path.insert(0, design.rstrip("/") + "/cad")
    import speaker_module as sm

    d = old_data(old_html)
    if d.get("step"):
        raise SystemExit("this data is already at step " + d["step"])
    items, meshes = d["items"], d["meshes"]
    shell = [i for i in items if i["g"] == "shells"]
    baffle = [i for i in items if i["g"] == "baffles" and i["x"] == RIGHT + LEFT and meshes[i["s"]]["h"][2] > 5]
    assert len(shell) == 1 and len(baffle) == 1 and shell[0]["x"] == RIGHT + LEFT

    # 1. shell and baffle from today's CAD
    meshes[shell[0]["s"]] = pack(triangles(sm.make_shell(), 0.1, 0.3))
    meshes[baffle[0]["s"]] = pack(triangles(sm.make_baffle(), 0.1, 0.3))

    # 2. frames on the recess floors: woofer parts and their screws 0.5 mm back (page Y), radiator parts and their
    #    screws 0.5 mm outwards (page X). They are the copies whose placement still carries the old 0.5 mm.
    moved = {"woofer": 0, "radiator": 0}
    wy, pr = sm.WY, (sm.PR_Z, sm.PR_Y)
    for it in items:
        x = it["x"]
        for k in range(0, len(x), 12):
            X, Y, Z = x[k + 3], x[k + 7], x[k + 11]
            if it["g"] == "drivers" and abs(Y - 0.5) < 1e-6 and abs(Z - wy) < 1e-6:
                x[k + 7] = 0.0; moved["woofer"] += 1
            elif it["g"] == "radiators" and min(abs(X + 0.5), abs(X + 599.5)) < 1e-6:
                x[k + 3] = 0.0 if abs(X + 0.5) < 1e-6 else -600.0; moved["radiator"] += 1
    screws = [i for i in items if i["g"] == "drivers" and len(i["x"]) == 96]      # the eight woofer screws
    assert len(screws) == 1 and abs(meshes[screws[0]["s"]]["c"][2] - meshes[screws[0]["s"]]["h"][2] + 3.5) < 0.6
    for k in range(0, 96, 12):
        screws[0]["x"][k + 7] -= 0.5
    assert moved == {"woofer": 22, "radiator": 32}, moved

    # 3. the driver gaskets, in their places (as cad/speaker_module.py puts them)
    ring_w = sm.ring_gasket(sm.GL_R_WOOFER).mirror("XY").translate((sm.WX, sm.WY, sm.W_REC + sm.GL_D))
    ring_r = (sm.ring_gasket(sm.GL_R_PR).mirror("XY").rotate((0, 0, 0), (0, 1, 0), 90)
              .translate((sm.PR_REC + sm.GL_D, sm.PR_Y, sm.PR_Z)))
    flat = sm.wg_gasket().mirror("XY").translate((sm.TX, sm.TY, sm.INS_POCKET))
    d["groups"].insert(3, {"k": "gaskets", "t": "Driver gaskets (woofer, waveguide, radiator)"})
    at = max(n for n, i in enumerate(items) if i["g"] == "baffles") + 1
    for wp, e in ((ring_w, [120.0, -112.0, 0.0, -120.0, -112.0, 0.0]), (flat, [120.0, -112.0, 0.0, -120.0, -112.0, 0.0]),
                  (ring_r, [160.0, 0.0, 0.0, -160.0, 0.0, 0.0])):
        meshes.append(pack(triangles(wp, 0.02, 0.15)))
        items.insert(at, {"s": len(meshes) - 1, "g": "gaskets", "c": GASKET_COLOUR, "a": 1.0, "x": RIGHT + LEFT, "e": e})
        at += 1
    d["step"] = STEP
    with open(out_js, "w", encoding="utf-8") as f:
        f.write("/* The tabletop speakers as a 3D model, design step " + STEP + ". Made by tools/build_speakers_data.py. */\n")
        f.write("window.SPEAKERS_DATA = " + json.dumps(d, separators=(",", ":")) + ";\n")
    print("meshes", len(meshes), "items", len(items), "moved", moved)


if __name__ == "__main__":
    main(*sys.argv[1:4])
