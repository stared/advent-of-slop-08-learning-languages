import type { Picture } from './art';

export const pigments: Record<string, number> = { red: 5, blue: 219, gold: 43 };
export const shapes = ['circle', 'heart', 'hexagon'];
export const shades = ['bright', 'dark'];
export const textures = ['large', 'small', 'jagged'];
const arithmetic: Record<string, (a: number, b: number) => number> = {
  '+': (a, b) => a + b,
  '−': (a, b) => a - b,
  '×': (a, b) => a * b,
  '÷': (a, b) => a / b,
};
export const operations = Object.keys(arithmetic);
export const initialPicture: Picture = {
  shape: 'circle',
  color: 'hsl(5 72% 52%)',
  size: 1,
  jagged: false,
};
export type Board = (string | null)[];
type Kind = 'color' | 'shape' | 'picture' | 'number';
export interface Item {
  kind: Kind;
  label: string;
  start: number;
  end: number;
  picture?: Picture;
  hue?: number;
  shade?: string;
  value?: number;
  expr?: string;
  key?: string;
}
export interface Port {
  label: string;
  kind: Kind;
  item?: Item;
}
export interface Frame {
  stack: Item[];
  sockets: Map<number, Port[]>;
  results: Map<number, Item>;
  error: string;
  done: boolean;
}
export function ports(word: string): Port[] {
  if (word === 'draw')
    return [
      { label: 'which?', kind: 'color' },
      { label: 'what?', kind: 'shape' },
    ];
  if (shades.includes(word)) return [{ label: 'which?', kind: 'color' }];
  if (textures.includes(word)) return [{ label: 'what?', kind: 'shape' }];
  if (operations.includes(word))
    return [
      { label: 'a', kind: 'number' },
      { label: 'b', kind: 'number' },
    ];
  return [];
}
export function literal(word: string, i: number): Item | undefined {
  const base = { label: word, start: i, end: i };

  if (Object.hasOwn(pigments, word))
    return {
      ...base,
      kind: 'color',
      hue: pigments[word],
      picture: { ...initialPicture, color: `hsl(${pigments[word]} 72% 52%)` },
    };
  if (shapes.includes(word))
    return {
      ...base,
      kind: 'shape',
      picture: { ...initialPicture, shape: word, color: '#7b8390' },
    };
  if (/^\d+$/.test(word))
    return { ...base, kind: 'number', value: Number(word), expr: word, key: word };
}
function apply(word: string, args: Item[], end: number): Item {
  const a = args[0]!,
    b = args[1];
  if (shades.includes(word))
    return {
      ...a,
      end,
      label: word + ' ' + a.label,
      shade: word,
      picture: {
        ...a.picture!,
        color: `hsl(${a.hue} ${word === 'dark' ? '65% 26%' : '94% 60%'})`,
      },
    };
  if (textures.includes(word)) {
    const picture = { ...a.picture! };
    if (word === 'jagged') picture.jagged = true;
    else picture.size = word === 'large' ? 1.32 : 0.62;
    return { ...a, end, label: word + ' ' + a.label, picture };
  }
  if (word === 'draw')
    return {
      kind: 'picture',
      start: a.start,
      end,
      label: a.label + ' ' + b!.label,
      shade: a.shade,
      picture: { ...b!.picture!, color: a.picture!.color },
    };
  const value = arithmetic[word]!(a.value!, b!.value!);
  const keys = [a.key!, b!.key!];
  if (word === '+' || word === '×') keys.sort();
  return {
    kind: 'number',
    key: JSON.stringify([word, ...keys]),
    start: a.start,
    end,
    value,
    label: String(value),
    expr: `(${a.expr} ${word} ${b!.expr})`,
  };
}
export function inspect(board: Board): Frame {
  const frame: Frame = {
    stack: [],
    sockets: new Map(),
    results: new Map(),
    error: '',
    done: false,
  };
  let blocked = false;
  board.forEach((word, index) => {
    if (!word) return;
    const plain = literal(word, index);
    if (plain) {
      frame.stack.push(plain);
      return;
    }
    const holes = ports(word);
    frame.sockets.set(index, holes);
    if (blocked) return;
    const args = frame.stack.slice(-holes.length);
    // A lone shape can already occupy the second socket of "draw".
    const secondOnly =
      args.length === 1 &&
      holes.length === 2 &&
      args[0]!.kind === holes[1]!.kind &&
      args[0]!.kind !== holes[0]!.kind;
    if (secondOnly) holes[1]!.item = args[0];
    else
      args.forEach((arg, i) => {
        if (arg.kind === holes[i]?.kind) holes[i]!.item = arg;
      });
    if (!holes.every((p) => p.item)) {
      blocked = true;
      frame.error =
        word === 'draw'
          ? `“Draw” still needs ${holes.filter(port => !port.item).map(port => 'a ' + port.kind).join(' and ')}.`
          : operations.includes(word)
            ? `“${word}” needs two numbers before it.`
            : `“${word}” goes directly after a ${holes[0]?.kind}.`;
      return;
    }
    if (word === '÷' && args[1]!.value === 0) {
      blocked = true;
      frame.error = 'Division by zero is undefined.';
      return;
    }
    const result = apply(word, args, index);
    frame.results.set(index, result);
    frame.stack.splice(-holes.length, holes.length, result);
  });
  const result = frame.stack[0];
  frame.done =
    !blocked &&
    frame.stack.length === 1 &&
    !!result &&
    (result.kind === 'picture' ||
      (result.kind === 'number' && result.start !== result.end));
  return frame;
}
