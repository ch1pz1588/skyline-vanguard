// Writes docs/ROSTER.md from the hero data, so the list of forms and their controls never goes out of date.
import fs from 'node:fs';
import { HEROES, FORM_IDS } from '../src/data/heroes.js';
const lines = ['# Roster', '', 'You start as the monkey. All six heroes are unlocked from the start for testing. Turn off Settings > All heroes unlocked to earn them by touching their spirits in the city instead (one spirit is in the city for now).', 'Hold the right stick click to transform into your chosen hero and again to return to the monkey. Costumes are original designs.', ''];
for (const id of FORM_IDS) {
  const d = HEROES[id]; lines.push(`## ${d.name}, ${d.title}`, `${d.role}${d.spirit ? ' · Spirit: ' + d.spirit.hint : ' · Starting form'}`, '', d.blurb, '');
  for (const c of d.controls) lines.push('- ' + c); lines.push('');
  if (d.palettes.length > 1) lines.push('Colour schemes: ' + d.palettes.map((p) => p.name + (p.cost ? ` (${p.cost} cr)` : '')).join(', '), '');
}
fs.writeFileSync(new URL('../docs/ROSTER.md', import.meta.url), lines.join('\n')); console.log('docs/ROSTER.md:', FORM_IDS.length, 'forms');
