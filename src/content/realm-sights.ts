/** Each of these lines is read only after witnessing the corresponding scene.
 * They don't name any other relic or disclose how many scenes there are. */
export const SIGHTS = [
  {
    name: '空钟',
    line: '一屏息，两尾鱼从钟腹游了出来。头顶静悄悄的，脚下的石头却响了。',
    water: '井里有两尾鱼，绕着彼此游。',
  },
  {
    name: '日晷',
    line: '旧痕都磨圆了边。这一道只刻了一半，刚好能拿我的影子接上。',
    water: '井底的金线跟着时辰挪动。',
  },
  {
    name: '水灯',
    line: '水上两盏，水下三盏。轻轻一吹，多出来的灯影折成了一只纸船。',
    water: '那只纸船，竟从潭里漂到了井里。',
  },
] as const;
