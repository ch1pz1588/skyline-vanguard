// Soft dark patches on the ground under things that move (cars, enemies): 0.22. The buildings' and trees' shadows are baked into the
// street; these are for what the bake cannot know about. One flat square with a dark middle fading to nothing, drawn many times.
import * as THREE from 'three';

let TEX = null;
function blobTexture() {
  if (TEX || typeof document === 'undefined') return TEX; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  TEX = new THREE.CanvasTexture(c); return TEX;
}
/** `max` blobs, each w wide (x) and l long (z) before its own scale, lying flat. Set their matrices like any InstancedMesh. */
export function blobShadows(max, w = 1, l = 1) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), max);
  m.count = 0; m.frustumCulled = false; m.renderOrder = 1; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.name = 'blobShadows'; return m;
}
