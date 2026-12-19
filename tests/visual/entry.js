// Bundle for visual contact sheets (tests/visual/sheet.mjs): exposes the character builders to page scripts.
import * as THREE from 'three';
import * as RIG from '../../src/heroes/rig.js';
import { HEROES, HERO_IDS } from '../../src/data/heroes.js';
import * as AV from '../../src/heroes/avatar.js';
import * as MODELS from '../../src/enemies/models.js';
const { parseLook, emblemGeo } = AV;

const W = window;
W.SV_VIS = {
  THREE, RIG, AV, HEROES, HERO_IDS, parseLook, emblemGeo, MODELS,
  /** Renders a grid of tiles. tiles: [{ obj (Object3D), cam: { pos:[x,y,z], at:[x,y,z], fov }, label }] */
  sheet(tiles, cols, tw, th, bg = 0x1b2030) {
    const rows = Math.ceil(tiles.length / cols); const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); RIG.setCharEnv(r);
    r.setSize(cols * tw, rows * th); r.setPixelRatio(1); r.setScissorTest(true); document.body.appendChild(r.domElement);
    tiles.forEach((t, i) => {
      const scene = new THREE.Scene(); scene.background = new THREE.Color(t.bg ?? bg);
      // the game's daytime lights (see installLights in src/world/city.js); t.sun moves the sun for a tile
      scene.add(new THREE.HemisphereLight(0xe2ecfb, 0x8a7d6c, 1.5)); const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.fromArray(t.sun || [-40, 82, 60]); scene.add(sun);
      scene.add(t.obj); const cam = new THREE.PerspectiveCamera(t.cam.fov || 40, tw / th, 0.01, 100); cam.position.fromArray(t.cam.pos); cam.lookAt(new THREE.Vector3().fromArray(t.cam.at));
      const x = (i % cols) * tw, y = (rows - 1 - Math.floor(i / cols)) * th; r.setViewport(x, y, tw, th); r.setScissor(x, y, tw, th); scene.updateMatrixWorld(true); r.render(scene, cam);
    });
    const c = document.createElement('canvas'); c.width = cols * tw; c.height = rows * th; const x = c.getContext('2d'); x.drawImage(r.domElement, 0, 0);
    x.font = '600 15px sans-serif'; x.fillStyle = '#fff'; tiles.forEach((t, i) => { if (t.label) x.fillText(t.label, (i % cols) * tw + 8, Math.floor(i / cols) * th + 20); });
    c.id = 'sheet'; document.body.innerHTML = ''; document.body.appendChild(c); return true;
  },
};
