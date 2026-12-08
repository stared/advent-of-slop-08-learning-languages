import type { Picture } from './art';
export const pigments: Record<string, number> = { red: 5, blue: 219, gold: 43 };
export const shapes = ['circle', 'heart', 'hexagon'];
export const shades = ['bright', 'dark'];
export const textures = ['large', 'small', 'jagged'];
export const operations = ['+', '−', '×'];
export const palette = [
  ...Object.keys(pigments),
  ...shapes,
  ...shades,
  ...textures,
  'draw',
];
export const initialPicture: Picture = {
  shape: 'circle',
  color: 'hsl(5 65% 52%)',
  size: 1,
  jagged: false,
};
export interface Item {
  label: string;
  kind: 'person' | 'color' | 'shape' | 'picture' | 'number' | 'sentence';
  picture?: Picture;
  hue?: number;
  number?: number;
  expr?: string;
}
export interface Frame {
  stack: Item[];
  holes?: [string, string][];
  error?: string;
  scene?: string;
  rows?: number;
}
export function sentence(words: string[], count: number): Frame {
  const part = words.slice(0, count);
  const actors = part.filter((w) => w !== 'ate');
  const who = actors[0],
    what = actors[1];
  const frame: Frame = {
    stack: actors.map((label) => ({ label, kind: 'person' })),
  };
  if (who) frame.scene = who === 'Alex' ? 'alex' : 'apple';
  if (part.includes('ate')) {
    frame.holes = [
      ['who?', who ?? '…'],
      ['what?', what ?? '…'],
    ];
    if (words[0] === 'ate') {
      frame.holes = [
        ['who?', '…'],
        ['what?', '…'],
      ];
      frame.error = '“ate” needs someone and something.';
      frame.stack = [];
      delete frame.scene;
    } else if (who && what) {
      frame.scene = who === 'Alex' ? 'normal' : 'reverse';
      frame.stack = [
        {
          kind: 'sentence',
          label: who === 'Alex' ? 'Alex ate an apple.' : 'An apple ate Alex.',
        },
      ];
    }
  }
  return frame;
}
export function evaluate(words: string[], count: number): Frame {
  const stack: Item[] = [];
  let frame: Frame = { stack };
  for (const w of words.slice(0, count)) {
    frame = { stack };
    if (Object.hasOwn(pigments, w)) {
      stack.push({
        kind: 'color',
        label: w,
        hue: pigments[w],
        picture: { ...initialPicture, color: `hsl(${pigments[w]} 65% 52%)` },
      });
      continue;
    }
    if (shapes.includes(w)) {
      stack.push({
        kind: 'shape',
        label: w,
        picture: { ...initialPicture, shape: w, color: '#8b8981' },
      });
      continue;
    }
    if (/^\d+$/.test(w)) {
      stack.push({ kind: 'number', label: w, number: Number(w), expr: w });
      continue;
    }
    if (textures.includes(w) || shades.includes(w)) {
      const top = stack.at(-1),
        color = shades.includes(w);
      if (!top || top.kind !== (color ? 'color' : 'shape')) {
        frame.error = `“${w}” needs a ${color ? 'color' : 'shape'} before it.`;
        break;
      }
      const pic = { ...top.picture! };
      if (color)
        pic.color = `hsl(${top.hue} ${w === 'bright' ? '91% 62%' : '55% 28%'})`;
      if (w === 'large') pic.size = 1.36;
      if (w === 'small') pic.size = 0.6;
      if (w === 'jagged') pic.jagged = true;
      stack[stack.length - 1] = {
        ...top,
        label: `${w} ${top.label}`,
        picture: pic,
      };
      continue;
    }
    const a = stack.at(-2),
      b = stack.at(-1);
    if (w === 'draw') {
      frame.holes = [
        ['which?', a?.label ?? '…'],
        ['what?', b?.label ?? '…'],
      ];
      if (a?.kind !== 'color' || b?.kind !== 'shape') {
        frame.error = '“draw” takes a color, then a shape.';
        break;
      }
      stack.splice(-2, 2, {
        kind: 'picture',
        label: `${a.label} ${b.label}`,
        picture: { ...b.picture!, color: a.picture!.color },
      });
    } else if (operations.includes(w)) {
      if (a?.kind !== 'number' || b?.kind !== 'number') {
        frame.error = `“${w}” needs two piles.`;
        break;
      }
      const n =
        w === '+'
          ? a.number! + b.number!
          : w === '−'
            ? a.number! - b.number!
            : a.number! * b.number!;
      if (w === '×') frame.rows = a.number;
      stack.splice(-2, 2, {
        kind: 'number',
        number: n,
        label: String(n),
        expr: `(${a.expr} ${w} ${b.expr})`,
      });
    }
  }
  return frame;
}
