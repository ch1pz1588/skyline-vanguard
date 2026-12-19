#!/usr/bin/env python3
"""
Turn a .glb character (one textured mesh, like the ones Meshy makes) into a compact module the game can bundle:
    python3 -I scripts/import-model.py assets/tempestforge.glb tempestforge
writes src/heroes/models/tempestforge.js. Per-model settings (how big, where its joints are) are in MODELS below.

What it does: turns the model to face the way the game's heroes face (-Z), scales and lifts it so its eyes sit at the rig's eye height,
works out smooth normals (the file has none), marks which vertices are cloth or fur (by their colour in the texture: they must hang from
the body, not follow the arms), packs positions, normals and texture coordinates into 16 and 8 bit numbers, and re-encodes the texture.
Since 0.13.5 it also: turns the texture's glow lines to the hero's own glow colour (the draft file has them violet; the player's reference
has them electric blue) and writes a second small texture of just that glow, so the lines shine in the dark; lifts the patch of the
helm's front out as its own little mesh (`face`), on which the game paints a sharp visor (the file's own face is a blur a few texels
across); and reads the armour's navy and bronze off the texture (`pal`), so the game's hands and hammer can be made in the same colours.
The .glb is only ever read as data.
"""
import sys, struct, json, io, base64, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# joints are given in the MODEL's own coordinates (as it comes: facing +Z, about 1 unit tall), for its +X arm; they are mirrored for the other.
MODELS = {
    'tempestforge': dict(scale=1.1, eye_y=0.33, eye_to=0.69, tex=1024, quality=84,
                         shoulder=(0.26, 0.17, 0.0), elbow=(0.285, -0.11, 0.045), wrist=(0.295, -0.335, 0.135),
                         waist=-0.27, spine=-0.12, chest=0.03, neck=0.245, head=0.265, head_c=0.35, arm_gate=0.19,
                         glow=(0x49, 0xc0, 0xff), glow_hue=(222, 300), face=dict(x=0.1, y0=0.535, y1=0.708, half=[(0.535, 0.03), (0.57, 0.046), (0.63, 0.07), (0.67, 0.086), (0.69, 0.1)], slope=1.2, slack=0.03, plate=0.668),  # glow: the colour its lines become; glow_hue: which hues (degrees) count as glow in the file; face: the helm-front patch in GAME space (x: half-width of its painting; y0, y1: bottom and top; half: the helm's own half-width at each height, so the fur collar beside it is left out; slope, slack: how fast the helm falls away from its middle line and how far behind that a point may be and still be helm; plate: the height below which the face plate is repainted plain navy)
                         cloth=lambda r, g, b: ((r > 40) & (g < r * 0.42) & (b < r * 0.42)) | ((r > 150) & (g > 150) & (b > 140) & (abs(r - b) < 50))),  # red cloth (also in shadow; bronze in shadow is brown, with far more green), white fur
    # Redline (0.16): the player's own armoured bust. No cloth. Its red face lens is the only glow (and becomes his red-orange); the yellow-framed
    # face piece is also cut out as `visor`, the part that comes off in his ultimate (face.visor: its outline)
    'redline': dict(scale=1.1, eye_y=0.33, eye_to=0.69, tex=1024, quality=84,
                    shoulder=(0.275, 0.165, -0.07), elbow=(0.305, -0.1, -0.05), wrist=(0.345, -0.3, 0.05),
                    waist=-0.3, spine=-0.14, chest=0.02, neck=0.24, head=0.26, head_c=0.36, arm_gate=0.215,
                    glow=(0xff, 0x4a, 0x1c), glow_hue=(-20, 12), glow_val=(0.14, 0.3), face=dict(x=0.105, y0=0.575, y1=0.775, half=[(0.575, 0.04), (0.62, 0.075), (0.68, 0.1), (0.775, 0.105)], slope=1.2, slack=0.035, keep=True,
                                                                  visor=[(-0.095, 0.77), (0, 0.716), (0.095, 0.77), (0.095, 0.68), (0.046, 0.632), (0.022, 0.58), (-0.022, 0.58), (-0.046, 0.632), (-0.095, 0.68)]),  # the outline of the face piece, seen from the front, in GAME space
                    cloth=lambda r, g, b: r < -1),
    # Aetherion (0.25): the player's own red and silver armoured bust. No cloth. Its blue lights (visor band, chest, ears, forearms) are the glow
    # and become his blue; the face is kept as modelled.
    'aetherion': dict(scale=1.1, eye_y=0.33, eye_to=0.69, tex=1024, quality=84,
                      shoulder=(0.27, 0.17, 0.0), elbow=(0.355, -0.085, 0.0), wrist=(0.39, -0.33, 0.02),
                      waist=-0.3, spine=-0.14, chest=0.02, neck=0.235, head=0.255, head_c=0.37, arm_gate=0.215,
                      glow=(0x38, 0xb6, 0xff), glow_hue=(170, 255), face=dict(x=0.105, y0=0.575, y1=0.775, half=[(0.575, 0.04), (0.62, 0.075), (0.68, 0.1), (0.775, 0.105)], slope=1.2, slack=0.035, keep=True),
                      cloth=lambda r, g, b: r < -1),
    # Dealer (0.26): the player's own top-hatted gambler bust: black, deep red and gold. Its pink lights are the glow. The face is kept as modelled.
    'dealer': dict(scale=1.1, eye_y=0.27, eye_to=0.69, tex=1024, quality=84,
                   shoulder=(0.275, 0.16, 0.0), elbow=(0.34, -0.12, 0.0), wrist=(0.365, -0.34, 0.02),
                   waist=-0.3, spine=-0.16, chest=0.0, neck=0.18, head=0.2, head_c=0.33, arm_gate=0.215,
                   glow=(0xff, 0x3f, 0xb4), glow_hue=(285, 340), face=dict(x=0.105, y0=0.575, y1=0.775, half=[(0.575, 0.04), (0.62, 0.075), (0.68, 0.1), (0.775, 0.105)], slope=1.2, slack=0.035, keep=True),
                   cloth=lambda r, g, b: r < -1),
}

def main(src, name):
    C = MODELS[name]; raw = open(src, 'rb').read(); n0 = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n0]); bin0 = 20 + n0 + 8
    def view(ai):
        a = J['accessors'][ai]; bv = J['bufferViews'][a['bufferView']]; off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        dt = np.dtype({5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]); nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; st = bv.get('byteStride') or dt.itemsize * nc
        return np.ndarray((a['count'], nc), dt, raw, off, (st, dt.itemsize)).copy()
    prim = J['meshes'][0]['primitives'][0]; P = view(prim['attributes']['POSITION']).astype(np.float64); UV = view(prim['attributes']['TEXCOORD_0']).astype(np.float64); I = view(prim['indices']).reshape(-1, 3).astype(np.int64)
    node = next((n for n in J.get('nodes', []) if 'mesh' in n), {}); assert len(P) < 65536, 'too many vertices for 16-bit indices: lower the detail when exporting'
    im = J['images'][J['textures'][J['materials'][prim['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; bv = J['bufferViews'][im['bufferView']]
    tex = Image.open(io.BytesIO(raw[bin0 + bv.get('byteOffset', 0): bin0 + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
    # cloth or fur, from the colour under each vertex (then spread one step along the mesh so the edge is not ragged)
    # the glow lines: violet in the file -> the hero's glow colour. w is how much of a glow pixel each texel is (bright, saturated, in the hue window)
    T0 = np.asarray(tex).astype(np.float64); mxc = T0.max(2); mnc = T0.min(2); val = mxc / 255.0; sat = (mxc - mnc) / np.maximum(mxc, 1e-6); dlt = np.maximum(mxc - mnc, 1e-6)
    r_, g_, b_ = T0[..., 0], T0[..., 1], T0[..., 2]; hue = np.where(mxc == r_, ((g_ - b_) / dlt) % 6, np.where(mxc == g_, (b_ - r_) / dlt + 2, (r_ - g_) / dlt + 4)) * 60.0
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); h0, h1 = C.get('glow_hue', (222, 300))
    hueW = np.where(hue > 180, hue - 360, hue) if h0 < 0 else hue; v0, v1 = C.get('glow_val', (0.30, 0.52))  # (a window that starts below zero is one round red: hues just under 360 count as just under 0)
    gw = ss(h0 - 10, h0 + 4, hueW) * (1 - ss(h1 - 4, h1 + 10, hueW)) * ss(0.30, 0.50, sat) * ss(v0, v1, val)
    gc = np.array(C.get('glow', (73, 192, 255)), dtype=np.float64) / 255.0; lum = np.clip(val * 1.25 + 0.05, 0, 1)[..., None]; white = ss(0.80, 1.0, val)[..., None] * 0.35  # the brightest core of a line goes a little white
    # the helm, by where its triangles sit in the texture (positions in GAME space, as below): the file's face is a violet smear, which
    # the game paints over with a visor, so the smear is taken out here (dark navy, no glow); and its dome is grey where the player's
    # reference has it navy like the rest of the armour
    Qe = P * np.array([-1.0, 1.0, -1.0]) * C['scale']; Qe[:, 1] += C['eye_to'] - C['eye_y'] * C['scale']; Wt, Ht = tex.size
    def uvmask(sel, grow=2):
        img = Image.new('L', (Wt, Ht), 0); d = ImageDraw.Draw(img)
        for t in I[sel]: d.polygon([((UV[v, 0] % 1) * Wt, (UV[v, 1] % 1) * Ht) for v in t], fill=255, outline=255)
        return np.asarray(img.filter(ImageFilter.MaxFilter(2 * grow + 1)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float64) / 255.0
    Fc = C.get('face'); fm = np.zeros((Ht, Wt)); dm = np.zeros((Ht, Wt)); pm = np.zeros((Ht, Wt))
    def inface(Qv, F, pad=0.0):  # on the helm's front: inside its outline (which narrows to the chin), and no further back than the helm's prow falls away from its middle line. The fur collar and the cape's neck sit beside and behind that
        hy, hw = zip(*F['half']); half = np.interp(Qv[:, 1], hy, hw); box = (np.abs(Qv[:, 0]) <= half + pad) & (Qv[:, 1] >= F['y0'] - pad) & (Qv[:, 1] <= F['y1'] + pad * 0.5)
        ys = np.arange(F['y0'] - 0.02, F['y1'] + 0.021, 0.01); zc = np.array([Qv[(np.abs(Qv[:, 0]) < 0.014) & (np.abs(Qv[:, 1] - y) < 0.012), 2].min(initial=0.0) for y in ys]); zc = np.minimum(zc, np.median(zc[zc < 0]) + 0.03)  # the middle line, front-most at each height
        return box & (Qv[:, 2] < np.interp(Qv[:, 1], ys, zc) + F['slope'] * np.abs(Qv[:, 0]) + F['slack'] + pad)
    if Fc:
        front = inface(Qe, Fc, 0.006); fm = uvmask(front[I].all(1))
        notcloth = 1 - np.maximum(((r_ > 120) & (r_ > 2.0 * g_) & (r_ > 2.0 * b_)).astype(np.float64), ss(0.60, 0.70, val) * (1 - ss(0.22, 0.34, sat)))  # (never the cape's red or the fur's white, wherever the triangles lie)
        if 'plate' in Fc: pm = uvmask((inface(Qe, Fc) & (Qe[:, 1] < Fc['plate']))[I].all(1), 0) * notcloth  # the face plate under the brow: the file has it blotched grey and violet, lopsided
        if Fc.get('keep'): fm = fm * 0  # (keep: the file's own face is good and stays as it is)
        dome = (np.abs(Qe[:, 0]) < 0.098) & (Qe[:, 1] > 0.65) & (not Fc.get('keep')); dm = uvmask(dome[I].all(1), 0) * (1 - ss(0.30, 0.42, sat)) * ss(0.08, 0.16, val) * (1 - ss(0.50, 0.58, val))
    violet = ss(200, 216, hue) * (1 - ss(296, 312, hue)) * ss(0.22, 0.38, sat) * ss(0.16, 0.30, val); kf = fm * violet; gw = gw * (1 - fm)
    newc = (gc[None, None, :] * (1 - white) + white) * lum * 255.0; T1 = T0 * (1 - gw[..., None]) + newc * gw[..., None]
    T1 = T1 * (1 - kf[..., None]) + np.array([17.0, 24.0, 48.0])[None, None, :] * kf[..., None]
    T1 = T1 * (1 - dm[..., None]) + (np.array([34.0, 56.0, 118.0])[None, None, :] * np.clip(val / 0.36, 0.25, 1.9)[..., None]) * dm[..., None]
    shadeP = np.clip(val / max(float(np.median(val[pm > 0.5])) if (pm > 0.5).any() else 0.3, 0.05), 0.82, 1.12) * (1 - violet) + 0.95 * violet  # (keep a little of the file's own shading, none of its blotches)
    T1 = T1 * (1 - pm[..., None]) + (np.array([27.0, 44.0, 96.0])[None, None, :] * shadeP[..., None]) * pm[..., None]
    glow_tex = Image.fromarray(np.clip(newc * gw[..., None] + T1 * 0.14, 0, 255).astype(np.uint8))  # what shines by itself: the lines at full strength, and a little of everything (so the model never goes black in shade)
    navy = (b_ > r_ * 1.5) & (b_ > g_ * 1.15) & (val > 0.16) & (val < 0.46) & (gw < 0.05); bronze = (r_ > 140) & (g_ > 90) & (g_ < r_ * 0.85) & (b_ < g_ * 0.6)
    med = lambda m, d: [int(v) for v in np.median(T0[m], axis=0)] if m.any() else list(d)  # (a model with no navy or bronze in it, such as Aetherion's red and silver one, gets the defaults)
    pal = dict(navy=med(navy, (27, 44, 96)), bronze=med(bronze, (150, 110, 50)), glow=list(C.get('glow', (73, 192, 255))), glowShare=round(float((gw > 0.5).mean()), 4))
    tex = Image.fromarray(np.clip(T1, 0, 255).astype(np.uint8))
    T = np.asarray(tex).astype(np.float64); tx = np.clip((UV[:, 0] % 1) * tex.size[0], 0, tex.size[0] - 1).astype(int); ty = np.clip((UV[:, 1] % 1) * tex.size[1], 0, tex.size[1] - 1).astype(int); c = T[ty, tx]
    cloth = C['cloth'](c[:, 0], c[:, 1], c[:, 2]).astype(np.float64)
    # weld by position (texture seams split vertices): for smooth normals, and so cloth spreads across seams
    key = np.round(P * 20000).astype(np.int64); _, weld = np.unique(key, axis=0, return_inverse=True); weld = weld.reshape(-1); nw = weld.max() + 1
    cw = np.zeros(nw); cn = np.zeros(nw); np.add.at(cw, weld, cloth); np.add.at(cn, weld, 1); cw /= cn
    for _ in range(4):
        acc = np.zeros(nw); cnt = np.zeros(nw)
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(acc, weld[I[:, a]], cw[weld[I[:, b]]]); np.add.at(cnt, weld[I[:, a]], 1); np.add.at(acc, weld[I[:, b]], cw[weld[I[:, a]]]); np.add.at(cnt, weld[I[:, b]], 1)
        cw = 0.5 * cw + 0.5 * acc / np.maximum(cnt, 1)
    cloth = cw[weld]
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); nacc = np.zeros((nw, 3))
    for k in range(3): np.add.at(nacc, weld[I[:, k]], fn)
    N = nacc[weld]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    # into the game's space: turned to face -Z, scaled, eyes at the rig's eye height
    s = C['scale']; oy = C['eye_to'] - C['eye_y'] * s; R = np.array([-1.0, 1.0, -1.0])
    Q = P * R * s; Q[:, 1] += oy; N = N * R
    rig = lambda p: [round(float(p[0] * s), 4), round(float(p[1] * s + oy), 4), round(float(-p[2] * s), 4)]  # (x mirrored below per side; +X stays the right arm after the turn because both x and z flip)
    yy = lambda y: round(float(y * s + oy), 4)
    mn = Q.min(0); mx = Q.max(0); q16 = np.round((Q - mn) / (mx - mn) * 65535).astype('<u2'); uv16 = np.round(np.clip(UV, 0, 1) * 65535).astype('<u2'); n8 = np.round(np.clip(N, -1, 1) * 127).astype('i1'); c8 = np.round(cloth * 255).astype('u1')
    # the helm's front, as its own patch for the game to paint a visor on: front-facing triangles inside the face box, pushed 2 mm off the surface
    F = C.get('face'); face = None
    if F:
        ok = inface(Q, F) & (N[:, 2] < -0.02)  # (by place and facing only: the file's grey blotches read as fur by colour. Walls that face sideways are left out: a painting laid on from the front would smear down them)
        ft = I[ok[I].all(1)]; used = np.unique(ft); remap = -np.ones(len(Q), dtype=np.int64); remap[used] = np.arange(len(used))
        fp = Q[used] + N[used] * 0.002; fuv = np.stack([(Q[used, 0] + F['x']) / (2 * F['x']), (Q[used, 1] - F['y0']) / (F['y1'] - F['y0'])], 1)
        vis = None
        if F.get('visor'):  # the triangles of the patch whose colour says they are the face piece that comes off, and the model's own texture coordinates for them
            cen = Q[ft].mean(1); poly = F['visor']; inside = np.zeros(len(ft), dtype=bool)
            for k in range(len(poly)):  # (which triangles have their middle inside the outline: the even-odd rule)
                (xa, ya), (xb, yb) = poly[k], poly[(k + 1) % len(poly)]; cross = ((ya > cen[:, 1]) != (yb > cen[:, 1])) & (cen[:, 0] < (xb - xa) * (cen[:, 1] - ya) / (yb - ya + 1e-12) + xa); inside ^= cross
            vt = np.nonzero(inside)[0]; vis = dict(tris=int(len(vt)), sel=base64.b64encode(vt.astype('<u2').tobytes()).decode(), muv=base64.b64encode(np.round(np.clip(UV[used] % 1, 0, 1) * 65535).astype('<u2').tobytes()).decode())
        face = dict(verts=int(len(used)), tris=int(len(ft)), visor=vis, box=[-F['x'], F['x'], F['y0'], F['y1']], pos=base64.b64encode(fp.astype('<f4').tobytes()).decode(), nrm=base64.b64encode(np.round(np.clip(N[used], -1, 1) * 127).astype('i1').tobytes()).decode(),
                    uv=base64.b64encode(np.round(np.clip(fuv, 0, 1) * 65535).astype('<u2').tobytes()).decode(), idx=base64.b64encode(remap[ft].astype('<u2').tobytes()).decode())
    if tex.size[0] > C['tex']: tex = tex.resize((C['tex'], C['tex']), Image.LANCZOS)
    gbuf = io.BytesIO(); glow_tex.resize((512, 512), Image.LANCZOS).save(gbuf, 'WEBP', quality=78, method=6); glowb = gbuf.getvalue()
    buf = io.BytesIO(); tex.save(buf, 'WEBP', quality=C['quality'], method=6); texb = buf.getvalue()
    b64 = lambda a: base64.b64encode(a if isinstance(a, bytes) else a.tobytes()).decode()
    out = dict(name=name, verts=int(len(P)), tris=int(len(I)), min=[round(float(v), 5) for v in mn], max=[round(float(v), 5) for v in mx],
               P=dict(waist=yy(C['waist']), spine=yy(C['spine']), chest=yy(C['chest']), neck=yy(C['neck']), head=yy(C['head']), headC=yy(C['head_c']), eye=C['eye_to'],
                      sh=rig(C['shoulder']), el=rig(C['elbow']), wr=rig(C['wrist']), armGate=round(C['arm_gate'] * s, 4)),
               pal=pal, face=face, pos=b64(q16), uv=b64(uv16), nrm=b64(n8), cloth=b64(c8), idx=b64(I.astype('<u2')), tex='data:image/webp;base64,' + b64(texb), glow='data:image/webp;base64,' + b64(glowb))
    dst = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'heroes', 'models', name + '.js')
    with open(dst, 'w') as f:
        f.write('// Made by scripts/import-model.py from assets/%s.glb (the player\'s own model). Do not edit by hand: run the script again.\n' % name)
        f.write('// %d vertices, %d triangles; positions and texture coordinates are 16-bit, normals and the cloth mask 8-bit, all base64.\n' % (len(P), len(I)))
        f.write('export default ' + json.dumps(out) + ';\n')
    print('wrote', dst, round(os.path.getsize(dst) / 1024), 'KB;', len(P), 'verts', len(I), 'tris; texture', tex.size, round(len(texb) / 1024), 'KB; glow texture', round(len(glowb) / 1024), 'KB; cloth', round(float((cloth > 0.5).mean()), 3)); print(json.dumps(out['P'])); print(json.dumps(pal), 'face patch:', face and (face['verts'], face['tris']), 'visor tris:', face and face['visor'] and face['visor']['tris'])
    tex.save('/home/claude/work/glb/out/tex_new.png') if os.path.isdir('/home/claude/work/glb/out') else None

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
