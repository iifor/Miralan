import { expect, it } from 'vitest';
import { hashAt, unit } from '@/world/math/hash';
import { Matrix4 } from 'three';
import { generateCity, placeCity, groundAt, groundSurfaceAt } from '@/world/city/layout';
import { boundarySpans } from '@/world/city/boundary';
import { villageOutline, villageGroundEdge } from '@/world/city/outline';
import { cityNav } from '@/world/nav/grids';
import { GeometryBuilder } from '@/engine/render/geometry-builder';
import { buildCity } from '@/systems/city/build-city';

// Reference calculation visits every corner for every sector. Compare on the same
// JS engine so a libm rounding difference cannot invalidate a binary snapshot.
function allSectorRadii(city: ReturnType<typeof generateCity>): Float64Array {
  const tau = 2 * Math.PI,
    half = city.size / 2;
  const phase = unit(hashAt(city.seed, 'village-outline')) * tau;
  const axis = unit(hashAt(city.seed, 'village-axis')) * Math.PI;
  const corners: { bearing: number; radius: number }[] = [];
  function add(x: number, z: number) {
    const dx = x - (city.ox + half),
      dz = z - (city.oz + half);
    corners.push({ bearing: Math.atan2(dz, dx), radius: Math.hypot(dx, dz) + 6 });
  }
  for (const b of city.buildings) {
    const c = Math.cos(b.angle),
      s = Math.sin(b.angle);
    for (const u of [-b.hw - 2, b.hw + 2])
      for (const v of [-b.hd - 2, b.hd + b.garden + 3]) add(b.x + c * u + s * v, b.z - s * u + c * v);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * tau;
    add(city.square.x + Math.cos(a) * city.square.r, city.square.z + Math.sin(a) * city.square.r);
  }
  let radii = Float64Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * tau;
    const ellipse = 0.78 / Math.hypot(Math.cos(a - axis), Math.sin(a - axis) * 1.18);
    let r = half * ellipse * (1 + 0.075 * Math.sin(a * 3 + phase) + 0.045 * Math.cos(a * 5 - phase));
    for (const { bearing, radius } of corners) {
      const offset = Math.atan2(Math.sin(bearing - a), Math.cos(bearing - a));
      r = Math.max(r, radius * (1 - (offset / 0.26) ** 2));
    }
    return r;
  });
  for (let pass = 0; pass < 3; pass++)
    radii = radii.map((r, i) => Math.max(r, (radii[(i + 95) % 96]! + 2 * r + radii[(i + 1) % 96]!) / 4));
  return radii.map((r, i) => {
    const a = (i / 96) * tau;
    return Math.min(r, (half - city.cell / 2) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
  });
}

it('preserves every radius across angular sectors and the wraparound seam', () => {
  const city = generateCity('outline-seam', 17, 1);
  for (let i = 0; i < 384; i++) {
    const angle = (i / 384) * Math.PI * 2 - Math.PI;
    for (const epsilon of [-1e-12, 0, 1e-12]) {
      const layout = {
        ...city,
        buildings: city.buildings.map((b, k) => ({
          ...b,
          x: city.size / 2 + Math.cos(angle + epsilon) * 40,
          z: city.size / 2 + Math.sin(angle + epsilon) * 40,
          angle: angle + k * 0.17,
        })),
      };
      expect(villageOutline(layout).radii, `angle ${angle}, epsilon ${epsilon}`).toEqual(
        allSectorRadii(layout),
      );
    }
  }
});

it.each([1, 2, 3, 5])('gives %i-chunk villages an irregular border with safe road crossings', (chunks) => {
  const city = generateCity('outline', 77, chunks);
  const outline = villageOutline(city);
  let twiceArea = 0;
  for (let i = 0; i < outline.points.length; i++) {
    const a = outline.points[i]!,
      b = outline.points[(i + 1) % outline.points.length]!;
    twiceArea += a.x * b.z - b.x * a.z;
  }
  expect(Math.abs(twiceArea) / 2).toBeLessThan(city.size ** 2 * 0.94);
  const spans = boundarySpans({ ...city, boundary: 'fence' });
  expect(spans.filter((s) => Math.abs(s.tx) > 0.1 && Math.abs(s.tz) > 0.1).length).toBeGreaterThan(
    spans.length * 0.55,
  );
  const nav = cityNav({ ...city, boundary: 'fence' });
  for (let i = 0; i < city.roads.length; i++)
    if (city.roads[i]) expect(nav.walkable(i % city.n, Math.floor(i / city.n))).toBe(true);
  for (const span of spans) {
    expect(city.buildingOf[span.iz * city.n + span.ix]).toBe(0);
    expect(city.water[span.iz * city.n + span.ix]).toBe(0);
    expect(nav.walkable(span.ix, span.iz)).toBe(false);
  }
});

it('is seeded and translation invariant without mutating buildings, paint ids or generated features', () => {
  const city = generateCity('outline', 19, 2);
  const before = structuredClone(city);
  const a = villageOutline(city);
  const translated = placeCity(city, { x: 1500, z: -700 });
  const b = villageOutline(translated);
  a.points.forEach((p, i) => {
    expect(b.points[i]!.x - p.x).toBeCloseTo(1500, 6);
    expect(b.points[i]!.z - p.z).toBeCloseTo(-700, 6);
  });
  expect(villageOutline(generateCity('outline', 19, 2)).points).toEqual(a.points);
  expect(villageOutline(generateCity('outline', 20, 2)).points).not.toEqual(a.points);
  expect(city).toEqual(before);
});

it('keeps every courtyard mapped to a ground surface and removes the rigid corner apron from the rendered ground', () => {
  const city = generateCity('outline', 37, 2);
  const outline = villageOutline(city);
  for (let id = 0; id < city.surfaces.length; id++) {
    if (city.surfaces[id]!.kind !== 'ground') continue;
    const p = outline.patches.get(id)!;
    expect(p).toBeDefined();
    expect(groundSurfaceAt(city, p.x, p.z)).toBe(id);
    // The entire centre cell is uncut, not just a subpixel spot.
    for (const dx of [-2, 2])
      for (const dz of [-2, 2]) expect(villageGroundEdge(city, id, p.x + dx, p.z + dz)).toBeLessThan(0.5);
  }
  const tiles = buildCity(city, { addBox() {} });
  const merged = new GeometryBuilder();
  for (const t of tiles) merged.append(t.full, new Matrix4());
  const geometry = merged.build();
  const pane = geometry.getAttribute('aPane');
  const pos = geometry.getAttribute('position');
  let clipped = 0;
  let softSides = 0;
  for (let i = 0; i < pane.count; i++) {
    if (pane.getX(i) === -3 && pane.getY(i) > 1) clipped++;
    // Roof tiles keep their place on the roof far below the yard marks.
    if (pane.getX(i) >= -4 || pane.getX(i) < -32) continue;
    softSides++;
    expect(pos.getY(i) - groundAt(city, pos.getX(i), pos.getZ(i))).toBeCloseTo(0.024, 4);
  }
  expect(clipped).toBeGreaterThan(100);
  expect(softSides).toBeGreaterThan(0);
  geometry.dispose();
});
