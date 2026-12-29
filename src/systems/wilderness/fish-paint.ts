import * as THREE from 'three';
import { FISH_MARGIN, FISH_TILE } from './fish-shape';
import { Rng } from '@/world/math/rng';
import { FISH_SPECIES, type FishSpecies } from '@/content/fish';

type RGB = readonly [number, number, number];
const mix = THREE.MathUtils.lerp,
  smooth = THREE.MathUtils.smoothstep;

/** A small diffuse atlas, baked once per scene. Paint stays on the swimming body
 * and the mip chain softens fine marks when several fish are seen from the bank. */
export function makeFishPaint(species: FishSpecies = FISH_SPECIES[3]!): THREE.DataTexture {
  const { belly, flank, back, fin, key } = species;
  const width = FISH_TILE,
    height = FISH_TILE,
    span = width - 2 * FISH_MARGIN;
  const data = new Uint8Array(width * height * 4);
  const over = (i: number, rgb: RGB, alpha: number) => {
    for (let ch = 0; ch < 3; ch++) data[i + ch] = mix(data[i + ch]!, rgb[ch]!, alpha);
  };
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const h = THREE.MathUtils.clamp((v - 0.02) / 0.72, 0, 1);
    for (let x = 0; x < width; x++) {
      const u = THREE.MathUtils.clamp((x + 0.5 - FISH_MARGIN) / span, 0, 1),
        i = (y * width + x) * 4;
      data[i + 3] = 255;
      if (v > 0.77) {
        const f = (v - 0.8) / 0.18;
        const edge = smooth(u, 0.05, 0.78);
        over(i, back, 1);
        over(i, fin, 0.28 + edge * 0.72);
        if (key === 'koi' || key === 'carp') over(i, [212, 83, 35], 0.61 * (1 - edge));
        const rim = key === 'bluefin' ? ([255, 196, 69] as const) : belly;
        over(i, rim, smooth(u, 0.83, 0.964) * 0.89);
        over(i, back, smooth(Math.abs(f - 0.5), 0.44, 0.5) * 0.72);
        continue;
      }
      const ripple = 0.017 * Math.sin(17 * u) + 0.008 * Math.sin(42 * u + 4 * h);
      const dorsal = smooth(h + ripple, 0.47, 0.94);
      const side = smooth(h, 0.08, 0.44);
      for (let ch = 0; ch < 3; ch++) data[i + ch] = mix(mix(belly[ch]!, flank[ch]!, side), back[ch]!, dorsal);
      const line = h - 0.5 - 0.035 * Math.sin(4 * u);
      const trunk = smooth(u, 0.07, 0.18) * (1 - smooth(u, 0.7, 0.8));
      over(
        i,
        key === 'minnow' ? [49, 88, 102] : key === 'trout' ? [208, 85, 92] : [199, 151, 120],
        (1 - smooth(Math.abs(line), 0.013, key === 'minnow' ? 0.055 : 0.105)) *
          trunk *
          (key === 'trout' ? 0.59 : key === 'minnow' ? 0.8 : 0.12),
      );
      // Broad markings run across the back so the species read from above the water.
      const field = smooth(u, 0.04, 0.18) * (1 - smooth(u, 0.68, 0.81));
      if (key === 'mackerel') {
        const ribbons = Math.cos(121 * u + 1.12 * Math.sin(24 * h + 19 * u) + Math.sin(42 * u) + 4 * h);
        over(i, [21, 56, 87], field * smooth(h, 0.53, 0.81) * smooth(ribbons, -0.33, 0.21) * 0.96);
        over(i, [108, 211, 207], field * smooth(h, 0.48, 0.66) * smooth(-ribbons, 0.49, 1) * 0.64);
      } else if (key === 'bluefin') {
        const streak = h - 0.64 + 0.06 * Math.cos(7 * u);
        over(i, [36, 211, 225], field * (1 - smooth(Math.abs(streak), 0.008, 0.095)) * 0.91);
        const bars = Math.cos(82 * u + 3 * h);
        over(
          i,
          belly,
          field * smooth(bars, 0.18, 0.93) * (1 - smooth(Math.abs(h - 0.45), 0.014, 0.147)) * 0.56,
        );
      } else if (key === 'seabream') {
        const bars = Math.cos(42 * u + 1.2 * Math.sin(h * 5));
        over(i, [153, 69, 65], field * smooth(h, 0.3, 0.7) * smooth(bars, -0.23, 0.8) * 0.43);
        over(i, [255, 213, 164], field * smooth(-bars, 0.12, 1) * 0.25);
      } else if (key === 'crucian' || key === 'carp') {
        over(
          i,
          key === 'carp' ? [252, 176, 56] : [231, 200, 135],
          field * (1 - smooth(Math.abs(line), 0.02, 0.27)) * 0.37,
        );
      }
      const sheen = 1 - smooth(Math.abs(line + 0.068), 0, 0.04);
      over(i, belly, sheen * field * 0.29);
      if (key === 'koi') {
        // Irregular, interlocking islands of vermilion over pearl skin.
        const warp =
          0.37 * Math.sin(71 * u + 13 * h) +
          0.22 * Math.cos(97 * u - 36 * h) +
          0.304 * Math.sin(41 * h + 14 * u);
        const blot = (x: number, y: number, a: number, b: number) =>
          1 - ((u - x) / a) ** 2 - ((h - y) / b) ** 2;
        const red =
          Math.max(
            blot(0.177, 0.67, 0.086, 0.369),
            blot(0.28, 0.87, 0.071, 0.316),
            blot(0.435, 0.645, 0.102, 0.308),
            blot(0.536, 0.861, 0.117, 0.274),
            blot(0.609, 0.55, 0.068, 0.19),
            blot(0.848, 1.03, 0.114, 0.302),
            blot(0.755, 0.849, 0.06, 0.21),
          ) +
          0.376 * warp;
        over(i, [234, 216, 201], 0.23);
        over(i, [182, 42, 20], smooth(red, -0.16, 0.05) * 0.965);
        over(i, [236, 68, 33], smooth(red, 0.008, 0.69) * 0.82);
        over(i, [244, 126, 43], smooth(red + 0.35 * warp, 0.63, 1.37) * 0.42);
      }
    }
  }
  // Coordinates on the flank, from wrist to nose and from belly to spine.
  const dab = (u: number, h: number, ru: number, rh: number, rgb: RGB, strength: number) => {
    const cx = FISH_MARGIN + u * span,
      cy = (0.02 + h * 0.72) * height;
    const rx = ru * span,
      ry = rh * 0.72 * height;
    for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(height, cy + ry); y++)
      for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(width, cx + rx); x++) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
        over((y * width + x) * 4, rgb, strength * (1 - smooth(d, 0.32, 1)));
      }
  };
  const rng = new Rng(3761);
  for (let band = 0; band < (key === 'trout' ? 8 : 0); band++) {
    dab(
      0.12 + band * 0.078,
      rng.range(0.57, 0.7),
      rng.range(0.014, 0.024),
      rng.range(0.105, 0.17),
      [63, 87, 80],
      0.37,
    );
  }
  for (let i = 0; i < (key === 'trout' ? 112 : 0); i++) {
    const u = rng.range(0.085, 0.842),
      h = rng.range(0.48, 1);
    const ru = rng.range(0.004, 0.009),
      rh = rng.range(0.014, 0.037);
    dab(u, h, ru * 1.52, rh * 1.48, [195, 193, 154], 0.42);
    dab(u, h, ru, rh, i % 5 === 0 ? [156, 94, 70] : [54, 77, 75], 0.9);
  }
  if (key === 'seabream') {
    for (let row = 0; row < 3; row++)
      for (let n = 0; n < 12; n++) {
        dab(
          0.175 + n * 0.044 + row * 0.009,
          0.605 + row * 0.111 + 0.025 * Math.sin(n * 0.6),
          0.009,
          0.026,
          [47, 146, 179],
          0.95,
        );
      }
    dab(0.689, 0.694, 0.035, 0.109, [55, 58, 71], 0.95);
  }
  if (key === 'minnow') dab(0.12, 0.512, 0.045, 0.136, [42, 78, 88], 0.85);
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** All species share a single material/atlas across streamed chunks. */
export function makeFishAtlas(): THREE.DataTexture {
  const tiles = FISH_SPECIES.map((s) => makeFishPaint(s));
  const size = FISH_TILE,
    width = size * tiles.length,
    data = new Uint8Array(width * size * 4);
  tiles.forEach((tile, slot) => {
    const pixels = tile.image.data as Uint8Array;
    for (let y = 0; y < size; y++)
      data.set(pixels.subarray(y * size * 4, (y + 1) * size * 4), (y * width + slot * size) * 4);
    tile.dispose();
  });
  const texture = new THREE.DataTexture(data, width, size, THREE.RGBAFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
