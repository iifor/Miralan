// The paper wash and the streamed pool share the same stones and direction of flow.
// Keep all random-access indices stable so a returning player recognises the bank.
export const SPRING_STONES = 11;
export const INK_RUNS = 7;
export const SPRING_FLOWERS = 26;
export const springDetail = (seed: number, k: number) => {
  const v = Math.sin(seed * 0.0001 + k * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};
export function springStone(seed: number, i: number) {
  return {
    a: (i / SPRING_STONES) * 2 * Math.PI + springDetail(seed, i) * 0.3,
    size: 0.22 + springDetail(seed, i + 20) * 0.28,
  };
}
export function fishStone(seed: number) {
  let index = 0;
  for (let i = 1; i < SPRING_STONES; i++)
    if (springStone(seed, i).size > springStone(seed, index).size) index = i;
  return index;
}
export function springRun(seed: number, i: number) {
  return { a: springDetail(seed, i + 80) * Math.PI * 2, reach: 2.5 + springDetail(seed, i + 90) * 4 };
}
export function springFlower(seed: number, i: number) {
  return { a: springDetail(seed, i + 120) * Math.PI * 2, reach: 0.6 + springDetail(seed, i + 140) * 3.5 };
}
