// Dealer's playing card: one small picture shared by the card in his hand (heroes/dealer.js) and the cards in flight (game/combat.js), so
// every player sees the same card whoever threw it.
import * as THREE from 'three';

let CARD_TEX = null;
export function cardTexture() {
  if (CARD_TEX || typeof document === 'undefined') return CARD_TEX; const c = document.createElement('canvas'); c.width = 96; c.height = 144; const x = c.getContext('2d');
  x.fillStyle = '#f6f1e6'; x.fillRect(0, 0, 96, 144); x.strokeStyle = '#c9a24a'; x.lineWidth = 6; x.strokeRect(5, 5, 86, 134); x.fillStyle = '#ff3fb4'; x.beginPath(); x.moveTo(48, 34); x.lineTo(76, 72); x.lineTo(48, 110); x.lineTo(20, 72); x.closePath(); x.fill();
  CARD_TEX = new THREE.CanvasTexture(c); CARD_TEX.colorSpace = THREE.SRGBColorSpace; return CARD_TEX;
}
