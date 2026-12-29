import { RUINS } from './templates';

/** Coordinates on a single rubbing. Read by both the stone cutter and the
 * journal printer so a clue always survives the change of medium. */
type XY = readonly [number, number];
export interface Cut {
  strokes?: readonly (readonly XY[])[];
  spots?: readonly (readonly [number, number, number])[];
}
type Layer = Cut & { title: string; detail: string; finding: string };
export interface Rubbing {
  sun: Layer;
  moon: Layer;
  both: { title: string; detail: string; finding: string };
  match: readonly [number, number];
  postscript: string;
}

const arc = (cx: number, cy: number, rx: number, ry: number, from = 0, sweep = Math.PI, steps = 12): XY[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (sweep * i) / steps;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;
  });
const lantern = (x: number, y: number) => arc(x, y, 6, 7, 0, 2 * Math.PI, 9);

const marks: Record<(typeof RUINS)[number]['key'], Rubbing> = {
  'stone-circle': {
    sun: {
      title: '石上有一弯小舟',
      detail: '日光下，石上一道浅弧，两头翘起。',
      finding: '石上浅浅一道弯，像条小船。',
      strokes: [arc(0, 1, 38, 24)],
    },
    moon: {
      title: '五颗小豆子',
      detail: '月光下，石头上浮出五个小小的凹痕。',
      finding: '月下有五点凹痕，像谁撒了一把豆子。',
      spots: [
        [-29, -15, 9],
        [-11, -19, 7.5],
        [5, -17, 6.4],
        [19, -13, 5.3],
        [30, -7, 4.3],
      ],
    },
    both: {
      title: '踮起脚的那个人',
      detail: '五颗小豆子落到船头，小舟成了脚掌。石头上只有前半只脚印。那人踮得多高啊。',
      finding: '小舟的一头多了五个圆圆的脚趾。',
    },
    match: [2, 2],
    postscript: '那双湿脚印也朝着月亮。两张纸叠起来，脚趾的大小正好。',
  },
  'broken-bridge': {
    sun: {
      title: '桥上挂了两盏灯',
      detail: '桥栏上，两根绳子一样长。绳子底下吊着两盏圆灯。',
      finding: '桥栏下挂着两盏圆灯。',
      strokes: [
        [
          [-42, -21],
          [42, -21],
        ],
        [
          [-22, -21],
          [-22, -15],
        ],
        [
          [22, -21],
          [22, -15],
        ],
        lantern(-22, -8),
        lantern(22, -8),
      ],
    },
    moon: {
      title: '三圈碎光',
      detail: '三团光掉在河里。中间那一团，细细的水纹一直拖到岸边。',
      finding: '河里有三团光，中间那团拖着长尾巴。',
      strokes: [
        arc(-22, 8, 7, 7),
        arc(22, 8, 7, 7),
        arc(0, 12, 7, 7),
        [
          [0, 19],
          [8, 23],
          [25, 22],
          [35, 18],
        ],
      ],
      spots: [
        [-22, 7, 3],
        [22, 7, 3],
        [0, 11, 3],
      ],
    },
    both: {
      title: '多出来的那一盏',
      detail: '桥上两盏灯，河里三盏。中间那盏的倒影，在往岸边游。',
      finding: '桥上两盏灯，桥下却有三盏。',
    },
    match: [2, 1],
    postscript: '我在水榭里数过一次，还是多出一盏。下次要从水下往上数。',
  },
  'stele-grove': {
    sun: {
      title: '刻到一半的横线',
      detail: '长的、短的，越往上挨得越近。最上面那道，只刻了一半。',
      finding: '横线一层层往上，最后一笔没有刻完。',
      strokes: [
        [
          [-33, 20],
          [22, 20],
        ],
        [
          [-33, 4],
          [12, 4],
        ],
        [
          [-33, -9],
          [21, -9],
        ],
        [
          [-33, -19],
          [3, -19],
        ],
      ],
    },
    moon: {
      title: '月光下的小手',
      detail: '石屑落下来，露出一个小小的手掌。四根手指并得紧紧的。',
      finding: '石上贴着一只小手。',
      strokes: [
        [
          [38, 10],
          [26, 0],
          [26, -19],
          [23, -22],
          [20, -19],
          [20, -8],
          [20, -25],
          [16, -27],
          [13, -24],
          [13, -9],
          [13, -23],
          [9, -25],
          [6, -23],
          [6, -8],
          [6, -17],
          [3, -19],
          [0, -17],
          [0, 0],
          [-5, -4],
          [-10, -2],
          [-6, 6],
          [8, 14],
          [15, 23],
        ],
      ],
    },
    both: {
      title: '谁又长高了一点',
      detail: '最后一道刻痕刚好碰到小手的指尖。小时候，也有人在墙边按着我的头顶，说「站直了，再量一次」。',
      finding: '指尖按在最后一笔上，像在量身高。',
    },
    match: [1, 2],
    postscript: '日轮上也有一道只刻到一半的线。我把手按在拓纸上，指尖刚好接上。',
  },
  'hill-shrine': {
    sun: {
      title: '一扇很矮的门',
      detail: '青石上刻着一扇小门。门槛离地不过两个指头高。',
      finding: '石头上有扇很矮的拱门。',
      strokes: [
        [
          [-23, 20],
          [-23, -4],
        ],
        arc(0, -4, 23, 21, Math.PI),
        [
          [23, -4],
          [23, 20],
        ],
        [
          [-32, 20],
          [32, 20],
        ],
      ],
    },
    moon: {
      title: '夜里淌过一尾鱼',
      detail: '月影照见鱼鳍，鱼嘴前有一小串气泡。',
      finding: '一尾小鱼吐着泡泡。',
      strokes: [
        [
          [-34, -3],
          [-16, 11],
          [-16, -3],
          [-34, 11],
          [-34, -3],
        ],
        arc(0, 4, 16, 8, 0, Math.PI * 2, 12),
      ],
      spots: [
        [9, 2, 2],
        [22, 1, 2.4],
        [30, -4, 3.1],
        [38, -11, 2.2],
      ],
    },
    both: {
      title: '门开在水下',
      detail: '鱼身恰好压在门槛上方。那扇门，原是留给鱼过的。',
      finding: '鱼从门里穿了过去，连鳍都没碰着。',
    },
    match: [0, 1],
    postscript: '洞里的石门一样矮。小门旁水声那么响，站在岸上当然听不见敲门声。',
  },
  'old-waystation': {
    sun: {
      title: '驿站屋檐下',
      detail: '檐下的铜铃只剩个空壳。铃口磨得发亮。',
      finding: '铃口缺了东西，里头空空的。',
      strokes: [
        arc(0, -6, 16, 15, Math.PI),
        [
          [-16, -6],
          [-19, 4],
          [-24, 8],
          [24, 8],
          [19, 4],
          [16, -6],
        ],
        [
          [0, -21],
          [0, -29],
        ],
        [
          [-13, -3],
          [13, -3],
        ],
      ],
    },
    moon: {
      title: '向外漾的水纹',
      detail: '两弯细线从中间散开，一弯比一弯宽。',
      finding: '水纹一圈圈地往外漾。',
      strokes: [arc(0, 13, 16, 6), arc(0, 14, 29, 11), arc(0, 14, 39, 16, 0.28, Math.PI - 0.56)],
      spots: [[0, 14, 2.2]],
    },
    both: {
      title: '一滴水的分量',
      detail: '屋檐漏了。一滴水穿过空铃，落在井里。地上三圈涟漪，像三声铃响。',
      finding: '一滴水穿过空铃，在井里敲了三下。',
    },
    match: [0, 2],
    postscript: '在灯窟里，也是先觉着脚下在颤，才想起抬头去找铃。',
  },
};

export const rubbingFor = (template: number) => marks[RUINS[template]!.key];
