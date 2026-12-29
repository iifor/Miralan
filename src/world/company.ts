// People are remembered by the household AND the resident who lived there.
// Coordinates, moving actors and routes never go into personal notes.
import type { FishKind } from '@/content/fish';
import type { Journal, Witness } from './journey';
import { hashInts } from './math/hash';

export const ROADS = ['patrol', 'farm', 'fish', 'chop', 'street', 'meal', 'home', 'mage'] as const;
export type Road = (typeof ROADS)[number];
export const SOUVENIRS = ['knot', 'fish', 'stone', 'kite'] as const;
export type Souvenir = (typeof SOUVENIRS)[number];
export type Impression = { template: number; light: 'sun' | 'moon' | 'both' };
export type Companion = Witness & {
  kind: Road;
  night: boolean;
  season: number;
  gift?: Souvenir;
  specimen?: FishKind;
  print?: Impression;
  thanked?: true;
};
export const COMPANION_LIMIT = 256;

// Check the evidence again when loading and immediately before hanging a gift.
// The observations themselves are never spent.
export function canMake(book: Pick<Journal, 'fish' | 'stones' | 'winds'>, key: unknown): key is Souvenir {
  return (
    key === 'knot' ||
    (key === 'fish' && book.fish.length > 0) ||
    (key === 'stone' && book.stones.length > 0) ||
    (key === 'kite' && book.winds.length > 0)
  );
}

export function anecdote(face: number, kind: Road) {
  return hashInts(face, ROADS.indexOf(kind), 47) % 3;
}
