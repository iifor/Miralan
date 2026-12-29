import * as THREE from 'three';

// Each of four branch layouts has a strip of species.
export const CEDAR_PROFILE = 4;
export const SPRAY_PROFILES = CEDAR_PROFILE + 1;
export function sprayU(tile: number, profile: number, across: number): number {
  // Inset half a texel so a packed float can't sample the neighbouring species.
  return (tile % 2 + (profile + 0.5 + 0.5 * across * (255 / 256)) / SPRAY_PROFILES) * 0.5;
}

// Four hand-shaped fans. Coordinates run from the cut end of the twig
// (bottom centre) to its tip. The fourth number is the brush width.
const fans = [
  [[36, 123, -0.7, 14], [68, 90, -0.42, 19], [108, 36, -0.18, 22],
    [146, 65, 0.26, 23], [192, 71, 0.49, 16], [221, 139, 0.92, 18]],
  [[34, 88, -0.85, 15], [80, 43, -0.33, 18], [121, 81, 0.03, 22],
    [164, 98, 0.45, 21], [212, 69, 0.72, 13], [207, 162, 1.13, 16]],
  [[31, 163, -1.25, 13], [57, 113, -0.87, 21], [97, 96, -0.41, 17],
    [131, 48, 0.06, 16], [178, 57, 0.35, 20], [219, 112, 0.8, 16]],
  [[52, 74, -0.74, 16], [86, 103, -0.42, 16], [145, 32, 0.21, 19],
    [155, 101, 0.27, 18], [197, 101, 0.72, 15], [219, 155, 1.21, 14]],
] as const;

/** Red = coverage, green = pooled pigment to dry edge, blue = midrib.
 * Opaque backing keeps the paint stable through mip generation. */
export function makeCrownSprays(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512 * SPRAY_PROFILES;
  canvas.height = 512;
  const g = canvas.getContext('2d')!;
  g.fillStyle = 'rgb(0,128,0)';
  g.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 8017;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  let profile = 0;
  const blade = (x: number, y: number, angle: number, length: number, width: number, tone: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(width, length);
    const curl = random() * 0.42 - 0.21;
    g.fillStyle = `rgb(255,${tone},0)`;
    g.beginPath();
    g.moveTo(0, 0);
    if (profile === 0) {
      g.quadraticCurveTo(-0.51, -0.19, -0.29, -0.37);
      g.quadraticCurveTo(-0.62, -0.63, -0.22, -0.66);
      g.quadraticCurveTo(-0.34, -0.9, curl, -1);
      g.quadraticCurveTo(0.39, -0.86, 0.23, -0.63);
      g.quadraticCurveTo(0.63, -0.54, 0.3, -0.32);
      g.quadraticCurveTo(0.43, -0.17, 0, 0);
    } else if (profile === 1) {
      g.lineTo(-0.53, -0.22);
      g.lineTo(-0.28, -0.31);
      g.lineTo(-0.55, -0.76);
      g.lineTo(-0.17, -0.58);
      g.lineTo(curl, -1);
      g.lineTo(0.18, -0.56);
      g.lineTo(0.53, -0.73);
      g.lineTo(0.31, -0.32);
      g.lineTo(0.49, -0.19);
    } else if (profile === 2) {
      g.bezierCurveTo(-0.42, -0.22, -0.32, -0.61, curl, -1);
      g.bezierCurveTo(0.16, -0.69, 0.62, -0.41, 0, 0);
    } else {
      g.bezierCurveTo(-0.65, -0.19, -0.53, -0.88, curl, -1);
      g.bezierCurveTo(0.58, -0.91, 0.68, -0.29, 0, 0);
    }
    g.closePath();
    g.fill();
    g.clip();
    // One loaded edge, a broken sliver of light along the central vein.
    g.fillStyle = `rgb(255,${tone + 29},58)`;
    g.beginPath();
    g.moveTo(0, -0.03);
    g.quadraticCurveTo(0.11, -0.49, curl, -1);
    g.bezierCurveTo(0.17, -0.67, 0.68, -0.43, 0, -0.03);
    g.fill();
    g.fillStyle = `rgb(255,${tone + 43},196)`;
    g.beginPath();
    g.moveTo(-0.025, -0.08);
    g.quadraticCurveTo(0.01, -0.38, curl * 0.52, -0.7);
    g.quadraticCurveTo(0.12, -0.41, -0.025, -0.08);
    g.fill();
    g.restore();
  };
  // A flat fan of evergreen branchlets. Paint the shadow side first,
  // with narrow glints on the upward needles near the end of the shoot.
  function needles(tile: number) {
    const bend = (tile - 1.5) * 12;
    const stroke = (x: number, y: number, ex: number, ey: number, width: number, tone: number) => {
      g.strokeStyle = `rgb(255,${tone},0)`;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(ex, ey);
      g.stroke();
    };
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const side = i % 2 === 0 ? -1 : 1;
      const y = 239 - t * 171;
      const x = 128 + t * bend;
      stroke(x, y + 7, x + bend / 12, y - 16, 5 - 2 * t, 64);
      const dx = side * (85 - 65 * t) * (0.85 + 0.27 * random());
      const dy = -42 - 22 * random() + t * 19;
      const tone = 77 + 38 * t + 41 * random();
      stroke(x, y, x + dx, y + dy, 3.5, tone - 22);
      for (let j = 0; j < 30; j++) {
        const s = j / 30;
        const tilt = j % 2 ? -0.55 : 0.55;
        const reach = (11 + 14 * random()) * (1 - 0.38 * s);
        const px = x + dx * s, py = y + dy * s;
        stroke(px, py, px + side * reach * (0.59 + tilt), py - reach * (0.82 - tilt),
          2.6 + random() * 2.7, tone + 48 * s + 24 * random());
      }
    }
  }
  function paintFan(fan: (typeof fans)[number], tile: number) {
    g.save();
    g.translate(256 * ((tile % 2) * SPRAY_PROFILES + profile), tile < 2 ? 0 : 256);
    g.beginPath();
    g.rect(4, 4, 248, 248);
    g.clip();
    if (profile === CEDAR_PROFILE) {
      needles(tile);
      g.restore();
      return;
    }
    for (const [x, y, angle, width] of fan) {
      const bend = (x - 128) * 0.26;
      g.strokeStyle = 'rgb(255,62,0)';
      g.lineWidth = 1.65;
      g.beginPath();
      g.moveTo(128, 246);
      g.quadraticCurveTo(128 + bend, 174, x, y);
      g.stroke();
      const pairs = profile === 2 ? 18 : 14;
      for (let j = 0; j <= pairs; j++) {
        const t = 0.07 + 0.91 * j / pairs;
        const u = 1 - t;
        const px = 128 + 2 * t * u * bend + t * t * (x - 128);
        const py = u * u * 246 + 2 * u * t * 174 + t * t * y;
        const turn = j === pairs ? 0 : (j % 2 ? 1 : -1) * (0.67 + 0.68 * random());
        // Fill the shoulder of a shoot, with smaller leaves at both ends.
        const size = width * (0.65 + 0.39 * Math.sin(t * Math.PI)) * (0.76 + 0.39 * random());
        const heading = angle * 0.83 + turn * (profile === 2 ? 0.77 : 1.0);
        const tone = Math.round(46 + t * 91 + 61 * random());
        blade(px, py, heading, size * (profile === 2 ? 1.58 : 1.14), size * (profile === 2 ? 0.92 : 1.09), tone);
        // A forked shoot carries a second, smaller leaf. Leave occasional
        // gaps between pairs so light reaches the branch beneath.
        if (j % 2 === 0 && t > 0.23) {
          blade(px + Math.sin(heading) * size, py - Math.cos(heading) * size,
            heading - turn * 0.53, size * 0.98, size * 0.85, tone + 14);
        }
      }
    }
    g.restore();
  }
  for (profile = 0; profile < SPRAY_PROFILES; profile++) fans.forEach(paintFan);
  const texture = new THREE.CanvasTexture(canvas);
  // Keep compressed leaves legible on oblique boughs.
  texture.anisotropy = 2;
  texture.flipY = false;
  return texture;
}
