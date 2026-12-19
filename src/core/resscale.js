// Automatic resolution for the "Auto" graphics setting. When frames take longer than the headset's refresh allows, the game draws fewer
// pixels (the browser stretches them to fill each eye); when there is room to spare it climbs back, more carefully than it dropped.
// The game asks WebXR for the scale each frame (XRView.requestViewportScale); a browser without that just ignores it.
export class ResScaler {
  constructor({ min = 0.7, max = 1, down = 0.1, up = 0.05 } = {}) { this.min = min; this.max = max; this.down = down; this.up = up; this.scale = max; this.ema = 0; this.t = 0; this.hold = 0; this.cap = max; this.capT = 0; }
  /** dt: seconds since the last frame (real time); target: the headset's frame time (1/72 ...). Returns the scale to ask for. */
  update(dt, target) {
    if (!(dt > 0) || dt > 0.25) return this.scale; // (a pause or a hitch: no evidence either way)
    this.ema = this.ema ? this.ema + (dt - this.ema) * Math.min(1, dt * 4) : dt; this.t += dt; this.hold -= dt; this.capT -= dt;
    if (this.t < 0.5) return this.scale; this.t = 0;
    if (this.capT <= 0) this.cap = this.max; // after a minute, the level that was too much may be tried again
    if (this.ema > target * 1.12 && this.scale > this.min) { // missing frames: drop now, and remember that this level was too much
      this.cap = Math.max(this.min, this.scale - this.up); this.capT = 60; this.scale = Math.max(this.min, +(this.scale - this.down).toFixed(2)); this.hold = 6; this.ema = target;
    } else if (this.ema < target * 1.04 && this.hold <= 0 && this.scale < this.cap) { this.scale = Math.min(this.cap, +(this.scale + this.up).toFixed(2)); this.hold = 4; }
    return this.scale;
  }
}
