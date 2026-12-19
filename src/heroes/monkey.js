// THE MONKEY - everyone's starting form. Pure hand-powered movement with strong pushes and punches. No powers: A, B and X do nothing.
// Fur colour and accessories come from the Locker (Save.data.monkey).
import { KitHero } from './kithero.js';
import { monkeySpec } from './avatar.js';
import { Save } from '../core/save.js';

export class Monkey extends KitHero {
  makeSpec() { return monkeySpec(Save.data.monkey || {}); }
  get customUlt() { return true; } // no ultimate: Y opens the hero tablet (ui/dex.js)
  ultimate() {}
}
