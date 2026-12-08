import type { Picture } from './art';

export const pigments: Record<string, number> = { red: 5, blue: 219, gold: 43 };
export const shapes = ['circle', 'heart', 'hexagon'];
export const shades = ['bright', 'dark'];
export const textures = ['large', 'small', 'jagged'];
export const operations = ['+', '−', '×'];
export const initialPicture: Picture = {
  shape: 'circle',
  color: 'hsl(5 72% 52%)',
  size: 1,
  jagged: false,
};
export type Board = (string | null)[];
type Kind = 'actor' | 'color' | 'shape' | 'picture' | 'number' | 'sentence';
export interface Item {
  kind: Kind;
  label: string;
  start: number;
  end: number;
  picture?: Picture;
  hue?: number;
  value?: number;
  expr?: string;
}
export interface Port {
  label: string;
  kind: Kind;
  item?: Item;
}
export interface Frame {
  stack: Item[];
  sockets: Map<number, Port[]>;
  error: string;
  done: boolean;
}
export function ports(word: string): Port[] {
  if (word === 'ate')
    return [
      { label: 'who?', kind: 'actor' },
      { label: 'what?', kind: 'actor' },
    ];
  if (word === 'draw')
    return [
      { label: 'which?', kind: 'color' },
      { label: 'what?', kind: 'shape' },
    ];
  if (shades.includes(word)) return [{ label: 'which?', kind: 'color' }];
  if (textures.includes(word)) return [{ label: 'what?', kind: 'shape' }];
  if (operations.includes(word))
    return [
      { label: 'first', kind: 'number' },
      { label: 'second', kind: 'number' },
    ];
  return [];
}
export function literal(word: string, i: number): Item | undefined {
  const base = { label: word, start: i, end: i };
  if (word === 'Alex' || word === 'an apple') return { ...base, kind: 'actor' };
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
    return { ...base, kind: 'number', value: Number(word), expr: word };
}
function apply(word: string, args: Item[], end: number): Item {
  const a = args[0]!,
    b = args[1];
  if (shades.includes(word))
    return {
      ...a,
      end,
      label: word + ' ' + a.label,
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
      picture: { ...b!.picture!, color: a.picture!.color },
    };
  const value =
    word === '+'
      ? a.value! + b!.value!
      : word === '−'
        ? a.value! - b!.value!
        : a.value! * b!.value!;
  return {
    kind: 'number',
    start: a.start,
    end,
    value,
    label: String(value),
    expr: `(${a.expr} ${word} ${b!.expr})`,
  };
}
export function inspect(board: Board, sentence: boolean): Frame {
  const frame: Frame = {
    stack: [],
    sockets: new Map(),
    error: '',
    done: false,
  };
  if (sentence) {
    const nouns = board.flatMap((w, i) =>
      w && w !== 'ate' ? [literal(w, i)!] : [],
    );
    frame.stack = nouns;
    const verb = board.indexOf('ate');
    if (verb >= 0) {
      const holes = ports('ate');
      board
        .map((_, i) => i)
        .filter((i) => i !== verb)
        .forEach((pos, i) => {
          holes[i]!.item = nouns.find((n) => n.start === pos);
        });
      frame.sockets.set(verb, holes);
      if (!board.includes(null) && nouns.length === 2) {
        if (verb === 0) frame.error = 'Who did the eating?';
        else {
          frame.done = true;
          frame.stack = [
            {
              kind: 'sentence',
              start: 0,
              end: 2,
              label:
                nouns[0]!.label === 'Alex'
                  ? 'Alex ate an apple.'
                  : 'An apple ate Alex.',
            },
          ];
        }
      }
    }
    return frame;
  }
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
      (args[0]!.kind !== holes[0]!.kind ||
        (index >= 2 &&
          board[index - 2] === null &&
          args[0]!.end === index - 1));
    if (secondOnly) holes[1]!.item = args[0];
    else
      args.forEach((arg, i) => {
        if (arg.kind === holes[i]?.kind) holes[i]!.item = arg;
      });
    if (!holes.every((p) => p.item)) {
      blocked = true;
      frame.error =
        word === 'draw'
          ? 'Draw takes a color, then a shape.'
          : operations.includes(word)
            ? 'Two piles go before this sign.'
            : `“${word}” goes after a ${holes[0]?.kind}.`;
      return;
    }
    frame.stack.splice(-holes.length, holes.length, apply(word, args, index));
  });
  const result = frame.stack[0];
  const last = board.findLastIndex((w) => w !== null);
  frame.done =
    !blocked &&
    !board.slice(0, last + 1).includes(null) &&
    frame.stack.length === 1 &&
    !!result &&
    (result.kind === 'picture' ||
      (result.kind === 'number' && result.start !== result.end));
  return frame;
}
