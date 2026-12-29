// Preserve the runtime clip names and clocks of the original campaign.
import {readFileSync} from 'node:fs';
const wild=JSON.parse(readFileSync(new URL('../../src/content/ink-clips.json',import.meta.url),'utf8'));
const old={
  "frog": {
    "FrogArmature|Frog_Attack": 0.75,
    "FrogArmature|Frog_Death": 0.8333333134651184,
    "FrogArmature|Frog_Idle": 2.5,
    "FrogArmature|Frog_Jump": 0.875,
    "Walk": 0.9800000190734863,
    "Run": 0.5950000286102295,
    "Hit": 0.36000001430511475
  },
  "rat": {
    "RatArmature|Rat_Attack": 0.6666666865348816,
    "RatArmature|Rat_Death": 1.0833333730697632,
    "RatArmature|Rat_Idle": 2.375,
    "RatArmature|Rat_Jump": 0.8333333134651184,
    "RatArmature|Rat_Run": 0.5,
    "RatArmature|Rat_Walk": 1.3333333730697632,
    "Hit": 0.36000001430511475
  },
  "snake": {
    "SnakeArmature|Snake_Attack": 0.6666666865348816,
    "SnakeArmature|Snake_Idle": 2.0833332538604736,
    "SnakeArmature|Snake_Jump": 0.9583333134651184,
    "SnakeArmature|Snake_Walk": 0.8333333134651184,
    "Run": 0.5666666531562805,
    "Hit": 0.36,
    "Death": 0.88
  },
  "snake-angry": {
    "SnakeArmature|Snake_Attack": 0.6666666865348816,
    "SnakeArmature|Snake_Idle": 2.0833332538604736,
    "SnakeArmature|Snake_Jump": 0.9583333134651184,
    "SnakeArmature|Snake_Walk": 0.8333333134651184,
    "Run": 0.5666666531562805,
    "Hit": 0.36,
    "Death": 0.88
  },
  "spider": {
    "SpiderArmature|Spider_Attack": 0.75,
    "SpiderArmature|Spider_Death": 1.0416666269302368,
    "SpiderArmature|Spider_Idle": 4.166666507720947,
    "SpiderArmature|Spider_Jump": 0.7083333134651184,
    "SpiderArmature|Spider_Walk": 0.8333333134651184,
    "Run": 0.5666666626930237,
    "Hit": 0.36000001430511475
  },
  "wasp": {
    "WaspArmature|Wasp_Attack": 0.75,
    "WaspArmature|Wasp_Death": 0.75,
    "WaspArmature|Wasp_Flying": 1.5,
    "Idle": 1.9500000000000002,
    "Walk": 1.6800000000000002,
    "Run": 1.02,
    "Jump": 0.56,
    "Hit": 0.36
  },
  "star-mote": {
    "Death": 0.6666666865348816,
    "Flying": 0.8333333134651184,
    "Idle": 1.1666666269302368,
    "Attack": 1.1666666269302368,
    "Hit": 0.4583333432674408,
    "Walk": 0.9333333110809328,
    "Run": 0.5666666531562805,
    "Jump": 0.56
  },
  "star-orb": {
    "Death": 0.6666666865348816,
    "Flying": 0.8333333134651184,
    "Idle": 1.1666666269302368,
    "Attack": 1.1666666269302368,
    "Hit": 0.4583333432674408,
    "Walk": 0.9333333110809328,
    "Run": 0.5666666531562805,
    "Jump": 0.56
  },
  "star-wing": {
    "Death": 0.6666666865348816,
    "Flying": 0.8333333134651184,
    "Idle": 1.1666666269302368,
    "Attack": 1.1666666269302368,
    "Hit": 0.4583333432674408,
    "Walk": 0.9333333110809328,
    "Run": 0.5666666531562805,
    "Jump": 0.56
  },
  "star-brute": {
    "Death": 0.75,
    "Hit": 0.5833333134651184,
    "Idle": 1,
    "Jump": 0.3333333432674408,
    "Attack": 0.8333333134651184,
    "Run": 0.5416666865348816,
    "Walk": 0.6066666889190674
  }
};
export const clocks={...wild,...old};
export function kindOf(key){
  if(['blob/Wizard','cube/Wizard','skeleton/Skeleton_Mage'].includes(key))return 'spit';
  if(['frog','snake-angry','wasp','star-mote','star-wing','skeleton/Skeleton_Rogue','dinosaurs/Velociraptor'].includes(key))return 'lunge';
  return key.includes('/')&&clocks[key].Flying?'lunge':'melee';
}
export const short=s=>s.slice(s.lastIndexOf('_')+1);
