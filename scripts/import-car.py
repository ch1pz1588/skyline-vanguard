# Bring the player's car model (assets/car.glb, a textured sedan of 39,191 triangles) into the game as a traffic car (0.18).
#   python3 -I scripts/import-car.py assets/car.glb [triangles]
# The model is cut down to about 4,000 triangles (the game draws it only for the cars near you) and its 2048 px texture is baked into
# one flat colour per triangle. Triangles that are body paint are marked, so the game can repaint them: each car colour is the same model with other paint.
# Writes src/world/models/car.js: positions in metres (4.6 m long, wheels on y = 0, nose toward +z), normals, colours, the paint mark.
import sys, json, struct, io, base64, os
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import pyfqmr

src = sys.argv[1]; target = int(sys.argv[2]) if len(sys.argv) > 2 else 4000; LENGTH = 4.6
raw = open(src, 'rb').read(); n0 = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n0]); bin0 = 20 + n0 + 8
def view(ai):
    a = J['accessors'][ai]; bv = J['bufferViews'][a['bufferView']]; off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    dt = np.dtype({5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]); nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; st = bv.get('byteStride') or dt.itemsize * nc
    return np.ndarray((a['count'], nc), dt, raw, off, (st, dt.itemsize)).copy()
prim = J['meshes'][0]['primitives'][0]; P = view(prim['attributes']['POSITION']).astype(np.float64); UV = view(prim['attributes']['TEXCOORD_0']).astype(np.float64); I = view(prim['indices']).reshape(-1, 3).astype(np.int64)
im = J['images'][0]; bv = J['bufferViews'][im['bufferView']]; tex = Image.open(io.BytesIO(raw[bin0 + bv.get('byteOffset', 0): bin0 + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB'); T = np.asarray(tex).astype(np.float64)
k = LENGTH / (P[:, 2].max() - P[:, 2].min()); P = P * k; P[:, 0] -= (P[:, 0].max() + P[:, 0].min()) / 2; P[:, 2] -= (P[:, 2].max() + P[:, 2].min()) / 2; P[:, 1] -= P[:, 1].min()
# colour samples all over the original surface
rng = np.random.default_rng(3); A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; area = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2; n = 900000; t = rng.choice(len(I), n, p=area / area.sum()); r1 = np.sqrt(rng.random(n)); r2 = rng.random(n); w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
pts = A[t] * w[:, :1] + B[t] * w[:, 1:2] + C[t] * w[:, 2:]; uv = UV[I[t, 0]] * w[:, :1] + UV[I[t, 1]] * w[:, 1:2] + UV[I[t, 2]] * w[:, 2:]
col = T[np.clip((uv[:, 1] % 1) * tex.size[1], 0, tex.size[1] - 1).astype(int), np.clip((uv[:, 0] % 1) * tex.size[0], 0, tex.size[0] - 1).astype(int)]
r, g, b = col[:, 0], col[:, 1], col[:, 2]; mx = col.max(1); mn = col.min(1); sat = (mx - mn) / np.maximum(mx, 1); hue = np.where(mx == r, ((g - b) / np.maximum(mx - mn, 1e-6)) % 6, 3.0) * 60
# body paint: the model's salmon in light and shade (not the deeper red of the tail lights)
paint = ((hue < 30) | (hue > 350)) & (sat > 0.2) & (sat < 0.78) & (mx > 80); lum = mx; ref = np.median(lum[paint]); print('paint share', round(float(paint.mean()), 3), 'paint colour', np.median(col[paint], axis=0).round(), 'ref', ref)
# weld (texture seams split vertices), then cut the mesh down
key = np.round(P * 2000).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); V = P[first]; F = inv[I]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
s = pyfqmr.Simplify(); s.setMesh(V, F); s.simplify_mesh(target_count=target, aggressiveness=6, preserve_border=True, verbose=False); v2, f2, _ = s.getMesh(); v2 = np.asarray(v2, dtype=np.float64); f2 = np.asarray(f2, dtype=np.int64)
fn = np.cross(v2[f2[:, 1]] - v2[f2[:, 0]], v2[f2[:, 2]] - v2[f2[:, 0]]); vn = np.zeros_like(v2); [np.add.at(vn, f2[:, q], fn) for q in range(3)]; vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9); fnn = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9)
# one colour per triangle: from the samples nearest its middle and its corners pulled a third of the way in
tree = cKDTree(pts); pos, nrm, cols, pk = [], [], [], []
for ti, tri in enumerate(f2):
    c3 = v2[tri]; mid = c3.mean(0); q = np.vstack([mid, mid + (c3 - mid) * 0.5]); _, idx = tree.query(q, k=10); idx = idx.reshape(-1); isp = paint[idx].mean() > 0.5
    if isp: sh = float(np.clip(np.median(lum[idx][paint[idx]]) / ref, 0.6, 1.12)); cc = [255 * sh / 1.12] * 3
    else: cc = np.median(col[idx][~paint[idx]], axis=0)
    for q in range(3):
        pos.append(c3[q]); nn = vn[tri[q]] if np.dot(vn[tri[q]], fnn[ti]) > 0.5 else fnn[ti]; nrm.append(nn); cols.append(cc); pk.append(255 if isp else 0)  # (a hard corner keeps its face's own direction)
pos = np.array(pos, dtype='<f4'); nrm = np.round(np.clip(np.array(nrm), -1, 1) * 127).astype('i1'); cols = np.clip(np.round(np.array(cols)), 0, 255).astype('u1'); pk = np.array(pk, dtype='u1')
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
out = dict(source=os.path.basename(src), tris=int(len(f2)), verts=int(len(pos)), size=[round(float(x), 3) for x in (pos.max(0) - pos.min(0))], pos=b64(pos), nrm=b64(nrm), col=b64(cols), paint=b64(pk))
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'world', 'models', 'car.js'); os.makedirs(os.path.dirname(dst), exist_ok=True)
open(dst, 'w').write('// Made by scripts/import-car.py from ' + os.path.basename(src) + ': do not edit by hand.\nexport default ' + json.dumps(out) + ';\n')
print('wrote', os.path.normpath(dst), round(os.path.getsize(dst) / 1024), 'KB;', len(f2), 'triangles; size (m)', out['size'], '; painted triangles', int(pk.sum() / 255 / 3))
