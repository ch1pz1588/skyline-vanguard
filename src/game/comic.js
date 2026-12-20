// Comic-book flavour: big starburst words (POW! BAM! KAPOW!) that pop out of heavy hits and knockouts, and a hit-combo counter that
// floats at the lower right of your view while you keep landing hits. Words are rate-limited so a flurry of punches does not bury the
// screen, and they always face you.
import * as THREE from 'three';

const HIT_WORDS = ['POW!', 'BAM!', 'WHAM!', 'SMASH!', 'THWACK!', 'BOFF!', 'KRAK!', 'WHUMP!'];
const KO_WORDS = ['KAPOW!', 'BOOM!', 'SPLAT!', 'KABLAM!'];
const BIG_KO = ['KABOOM!', 'KRAKOOM!'];
// starburst / text colour pairs, like old comic panels
const STYLES = [['#ffd23a', '#e0262e'], ['#ff7a1a', '#ffffff'], ['#3ad0ff', '#ffe14a'], ['#ff3a7a', '#ffffff'], ['#b46bff', '#ffe14a'], ['#ffffff', '#e0262e']];
const COMBO_AT = new THREE.Vector3(0.3, -0.27, -1.05), POOL = 6, COMBO_TIME = 2.4;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

/** Draw a comic starburst with a word on it. */
function burstCanvas(word, style, w = 512, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), [bg, fg] = STYLES[style % STYLES.length];
  const cx = w / 2, cy = h / 2, spikes = 14, R = h * 0.48, r = h * 0.3, sx = (w * 0.47) / R;
  g.beginPath(); for (let i = 0; i < spikes * 2; i++) { const a = (i / (spikes * 2)) * Math.PI * 2 + 0.1, rr = i % 2 ? r * (0.9 + ((i * 37) % 7) / 40) : R * (0.86 + ((i * 53) % 9) / 60); g.lineTo(cx + Math.cos(a) * rr * sx, cy + Math.sin(a) * rr); } g.closePath();
  g.fillStyle = bg; g.fill(); g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#120a1a'; g.stroke();
  const size = Math.min(132, (w * 0.8) / Math.max(3, word.length * 0.52)); g.font = `900 italic ${size}px "Barlow Condensed", Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(cx, cy + 4); g.transform(1, 0, -0.12, 1, 0, 0); g.lineWidth = 20; g.strokeStyle = '#120a1a'; g.strokeText(word, 0, 0); g.lineWidth = 8; g.strokeStyle = fg === '#ffffff' ? '#e0262e' : '#ffffff'; g.strokeText(word, 0, 0); g.fillStyle = fg; g.fillText(word, 0, 0); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Comic {
  constructor(g) {
    this.g = g; this.cache = new Map(); this.nextT = 0; this.koT = 0; this.combo = 0; this.comboT = 0; this.best = 0; this.style = 0; this.words = 0;
    this.pool = Array.from({ length: POOL }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); s.visible = false; s.renderOrder = 31; g.scene.add(s); return { s, on: false, t: 0, base: 0.5 }; });
    // the combo counter
    this.cc = document.createElement('canvas'); this.cc.width = 512; this.cc.height = 192; this.ctex = new THREE.CanvasTexture(this.cc); this.ctex.colorSpace = THREE.SRGBColorSpace;
    this.counter = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ctex, transparent: true, depthTest: false, fog: false })); this.counter.renderOrder = 47; this.counter.visible = false; this.counter.scale.set(0.2, 0.075, 1); g.scene.add(this.counter);
    this.shown = -1; this.cPos = new THREE.Vector3(); this.pulse = 0;
  }
  tex(word, style) { const k = word + style; let t = this.cache.get(k); if (!t) { if (this.cache.size > 60) { for (const x of this.cache.values()) x.dispose(); this.cache.clear(); } t = burstCanvas(word, style); this.cache.set(k, t); } return t; }
  /** Pop a comic word at p (nudged towards the player so it is never inside the target). */
  word(p, word, size = 1, style = -1) {
    const g = this.g, head = g.rig.head, s = this.pool.find((q) => !q.on) || this.pool.reduce((a, b) => (a.t > b.t ? a : b));
    _v.copy(head).sub(p); const d = _v.length(); if (d > 0.01) _v.multiplyScalar(Math.min(0.9, d * 0.35) / d); s.s.position.copy(p).add(_v); s.s.position.y += 0.35;
    s.s.material.map = this.tex(word, style >= 0 ? style : (this.style = (this.style + 1) % STYLES.length)); s.s.material.rotation = (Math.random() - 0.5) * 0.5; s.s.material.opacity = 1; s.s.material.needsUpdate = true;
    s.on = true; s.t = 0; s.base = 0.42 * size; s.s.visible = true; this.words++;
  }
  /** A hit you landed (called for every hit that is not damage over time). */
  hit(e, total, crit, src) {
    const g = this.g; if (e.passive) return; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = COMBO_TIME; this.best = Math.max(this.best, this.combo); this.pulse = 1;
    if ([10, 25, 50, 100, 200].includes(this.combo)) { this.word(_v.copy(g.rig.head).addScaledVector(g.rig.headDir, 2).setY(g.rig.head.y + 0.25), `COMBO x${this.combo}!`, 1.2, 0); g.sfx.play('levelup', null, 0.35, 1.3); return; }
    if ((crit || total >= 40) && g.time >= this.nextT) { this.nextT = g.time + 0.32; this.word(src && src.distanceTo(e.pos) < 2.5 ? src : e.pos, HIT_WORDS[(Math.random() * HIT_WORDS.length) | 0], crit ? 1.15 : 1); }
  }
  /** You knocked a demon out. */
  ko(e) {
    const g = this.g; if (e.passive || g.time < this.koT) return; this.koT = g.time + 0.28; const big = e.kind === 'brute' || e.kind === 'ram' || e.kind === 'titan';
    this.word(e.pos, big ? BIG_KO[(Math.random() * BIG_KO.length) | 0] : KO_WORDS[(Math.random() * KO_WORDS.length) | 0], big ? 1.5 : 1.1);
  }
  update(dt) {
    const g = this.g, head = g.rig.head;
    for (const s of this.pool) if (s.on) {
      s.t += dt; if (s.t > 0.85) { s.on = false; s.s.visible = false; continue; }
      const k = s.t < 0.09 ? (s.t / 0.09) * 1.3 : s.t < 0.18 ? 1.3 - ((s.t - 0.09) / 0.09) * 0.3 : 1; const dist = s.s.position.distanceTo(head), sc = s.base * Math.max(0.7, Math.min(4, dist * 0.32)) * k;
      s.s.scale.set(sc * 2, sc, 1); s.s.material.opacity = s.t > 0.6 ? 1 - (s.t - 0.6) / 0.25 : 1; s.s.position.y += dt * 0.25;
    }
    if (this.cardS && this.cardS.visible) { // the title card: slams in, holds, then flies up and fades (1.7 s)
      this.cardT += dt; const t = this.cardT; if (t > 1.7) this.cardS.visible = false; else {
        _v.copy(g.rig.headDir); _v.y = Math.max(-0.42, Math.min(0.42, _v.y)); if (_v.lengthSq() < 1e-4) _v.set(0, 0, -1); _v.normalize(); this.cardS.position.copy(head).addScaledVector(_v, 2.2); this.cardS.position.y += 0.12 + (t > 1.25 ? (t - 1.25) * 0.8 : 0);
        const k = t < 0.12 ? 1.6 - (t / 0.12) * 0.6 : 1; this.cardS.scale.set(1.3 * k, 0.51 * k, 1); this.cardS.material.opacity = t > 1.25 ? 1 - (t - 1.25) / 0.45 : Math.min(1, t * 10); this.cardS.material.rotation = -0.05;
      }
    }
    if (this.cap && this.cap.visible) { // narration caption: slides in from the left at the upper left of your view, holds, fades (4 s)
      this.capT += dt; const t = this.capT; if (t > 4) this.cap.visible = false; else {
        const slide = t < 0.25 ? 1 - t / 0.25 : 0; _q.copy(g.rig.headQ); _v.set(-0.34 - slide * 0.25, 0.25, -1.1).applyQuaternion(_q).add(head); this.cap.position.copy(_v);
        this.cap.scale.set(0.46, 0.115, 1); this.cap.material.opacity = t > 3.4 ? 1 - (t - 3.4) / 0.6 : Math.min(1, t * 6);
      }
    }
    // combo counter: drawn only when it changes; it hangs at the lower right of your view and fades when the combo runs out
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    const show = this.combo >= 3; this.counter.visible = show && g.mode === 'world';
    if (show) {
      if (this.shown !== this.combo) { this.shown = this.combo; this.drawCounter(); }
      _q.copy(g.rig.headQ); _v.copy(COMBO_AT).applyQuaternion(_q).add(head); this.cPos.lerp(_v, this.counter.visible && this.cPos.lengthSq() > 0 ? 1 - Math.exp(-16 * dt) : 1); this.counter.position.copy(this.cPos);
      this.pulse = Math.max(0, this.pulse - dt * 5); const s = 1 + this.pulse * 0.18; this.counter.scale.set(0.2 * s, 0.075 * s, 1); this.counter.material.opacity = Math.min(1, this.comboT * 2.5);
    } else this.shown = -1;
  }
  drawCounter() {
    const c = this.cc, g = c.getContext('2d'), n = this.combo; g.clearRect(0, 0, c.width, c.height);
    const hot = n >= 50 ? '#ff3a7a' : n >= 25 ? '#ff7a1a' : n >= 10 ? '#ffd23a' : '#ffffff';
    g.font = '900 italic 132px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 18; g.strokeStyle = '#120a1a'; g.strokeText(String(n), 300, 96); g.fillStyle = hot; g.fillText(String(n), 300, 96);
    g.font = '900 italic 64px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'left'; g.lineWidth = 12; g.strokeText('HITS', 312, 70); g.fillStyle = '#ffffff'; g.fillText('HITS', 312, 70);
    g.font = '800 italic 40px "Barlow Condensed", Impact, sans-serif'; g.lineWidth = 9; g.strokeText('COMBO', 314, 128); g.fillStyle = hot; g.fillText('COMBO', 314, 128);
    this.ctex.needsUpdate = true;
  }
  /** The comic title card when you transform: the hero's name bursting out of a starburst in their colour, with their title under it. */
  intro(name, title, hex) {
    const g = this.g, c = document.createElement('canvas'); c.width = 1024; c.height = 400; const x = c.getContext('2d'), col = '#' + hex.toString(16).padStart(6, '0');
    const cx = 512, cy = 175, spikes = 18; x.beginPath(); for (let i = 0; i < spikes * 2; i++) { const a = (i / (spikes * 2)) * Math.PI * 2, rr = i % 2 ? 0.62 : 0.94 + ((i * 29) % 5) / 40; x.lineTo(cx + Math.cos(a) * rr * 470, cy + Math.sin(a) * rr * 165); } x.closePath();
    x.fillStyle = col; x.fill(); x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = '#120a1a'; x.stroke();
    const size = Math.min(150, 1500 / Math.max(5, name.length)); x.font = `900 italic ${size}px "Barlow Condensed", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.save(); x.translate(cx, cy); x.transform(1, 0, -0.14, 1, 0, 0); x.lineWidth = 24; x.strokeStyle = '#120a1a'; x.strokeText(name, 0, 0); x.lineWidth = 9; x.strokeStyle = '#ffffff'; x.strokeText(name, 0, 0); x.fillStyle = '#ffe14a'; x.fillText(name, 0, 0); x.restore();
    if (title) { x.font = '800 italic 52px "Barlow Condensed", Impact, sans-serif'; x.lineWidth = 12; x.strokeStyle = '#120a1a'; x.strokeText(title.toUpperCase(), cx, 352); x.fillStyle = '#ffffff'; x.fillText(title.toUpperCase(), cx, 352); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (!this.cardS) { this.cardS = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); this.cardS.renderOrder = 48; g.scene.add(this.cardS); }
    if (this.cardS.material.map) this.cardS.material.map.dispose(); this.cardS.material.map = t; this.cardS.material.needsUpdate = true; this.cardS.visible = true; this.cardT = 0;
  }
  /** A comic narration box ("MEANWHILE, IN THE GREENVEIL FOREST...") that slides in at the upper left of your view for a few seconds. */
  caption(line, sub = '') {
    const g = this.g, c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
    x.save(); x.translate(512, 128); x.rotate(-0.025); x.fillStyle = '#ffe14a'; x.strokeStyle = '#120a1a'; x.lineWidth = 12; x.beginPath(); x.rect(-490, -100, 980, sub ? 190 : 150); x.fill(); x.stroke();
    x.fillStyle = '#120a1a'; x.textAlign = 'left'; x.textBaseline = 'middle'; let size = 74; x.font = `800 italic ${size}px "Barlow Condensed", Impact, sans-serif`; while (x.measureText(line).width > 930 && size > 30) { size -= 4; x.font = `800 italic ${size}px "Barlow Condensed", Impact, sans-serif`; }
    x.fillText(line, -462, sub ? -42 : -25); if (sub) { x.font = '600 italic 40px "Barlow Condensed", Impact, sans-serif'; let s2 = sub; while (x.measureText(s2).width > 930 && s2.length > 10) s2 = s2.slice(0, -2); x.fillText(s2 + (s2 !== sub ? '...' : ''), -462, 42); }
    x.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (!this.cap) { this.cap = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); this.cap.renderOrder = 48; g.scene.add(this.cap); }
    if (this.cap.material.map) this.cap.material.map.dispose(); this.cap.material.map = t; this.cap.material.needsUpdate = true; this.cap.visible = true; this.capT = 0; this.captions = (this.captions || 0) + 1; this.lastCaption = line;
  }
  /** A big comic card in front of you (LEVEL UP!, MISSION COMPLETE!, K.O.!) with an optional line under it. */
  card(word, sub = '', hex = 0xffd23a) { this.intro(word, sub, hex); this.cards = (this.cards || 0) + 1; this.lastCard = word; }
  reset() { this.combo = 0; this.comboT = 0; for (const s of this.pool) { s.on = false; s.s.visible = false; } this.counter.visible = false; }
}
