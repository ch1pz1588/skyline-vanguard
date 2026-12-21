// Maps hero ids (see data/heroes.js) to their behaviour classes. Threadrunner and Aetherion are fully hand-written; the others are
// KitHeroes (movement kit + basic attack + three specials + ultimate + passive) with subclasses for what makes them unique.
import { Threadrunner } from './threadrunner.js';
import { Aetherion } from './aetherion.js';
import { TempestForge } from './tempestforge.js';
import { Earthshatter } from './earthshatter.js';
import { Bastion } from './bastion.js';
import { Razorback } from './razorback.js';
import { Redline } from './redline.js';
import { Monkey } from './monkey.js';
import { KitHero } from './kithero.js';
import { HEROES } from '../data/heroes.js';
import { Dealer } from './dealer.js';
import { SEVEN } from './seven.js';

export const HERO_CLASSES = { monkey: Monkey, threadrunner: Threadrunner, aetherion: Aetherion, tempestforge: TempestForge, earthshatter: Earthshatter, bastion: Bastion, razorback: Razorback, redline: Redline, dealer: Dealer, ...SEVEN };
export function makeHero(g, id) { if (!HEROES[id]) id = 'monkey'; const C = HERO_CLASSES[id] || KitHero; return new C(g, id); }
