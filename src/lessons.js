import { inspect } from './machine.ts';
import { stamp } from './art.ts';

const artWords = ['red', 'heart', 'blue', 'draw', 'circle', 'gold', 'hexagon'];
const mathWords = ['3', '−', '2', '×', '+'];
// A target describes the picture on the paper. Other valid pictures still draw.
const basicDrawings = [
  { label: 'A red heart', matches: item => item.label === 'red heart' },
  { label: 'A blue circle', matches: item => item.label === 'blue circle' },
];
export const lessons = [
  { title: 'Can you rearrange this sentence?', words: ['Alex', 'ate', 'an apple'], slots: 3 },
  { title: 'From here on, the verb comes last.', example: [['gold', 'hexagon', 'draw']] },
  { title: 'What can you draw?', words: artWords, slots: 3, drawing: true, tasks: basicDrawings },
  { title: 'Put the sign after the numbers.', example: [['4', '1', '+']] },
  { title: 'What can you make with 2 and 3?', words: mathWords, slots: 3 },
  { title: 'Use the result in the next step.', example: [['4', '1', '+', '2', '×'], ['5', '2', '×']] },
  ...[
    ['(8 − 3) × 2', ['8', '×', '3', '−', '2'], ['8','3','−','2','×']],
    ['8 − (3 × 2)', ['8', '×', '3', '−', '2'], ['8','3','2','×','−']],
    ['(2 + 3) × (7 − 4)', ['2', '×', '3', '−', '7', '+', '4'], ['2','3','+','7','4','−','×']],
  ].map(([title, words, target]) => ({ title, words, target: inspect(target).stack[0].key, slots: words.length })),
];

function shapeCard(item) {
  const c = document.createElement('canvas');
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', item.label);
  return c;
}

export function showStack(surface, frame) {
  surface.replaceChildren();
  for (const item of frame.stack) {
    const number = document.createElement('span');
    number.textContent = item.value;
    surface.append(number);
  }
}

// Each line is a step the player can read at their own pace.
export function showExample(paper, lines) {
  paper.replaceChildren();
  paper.hidden = !lines;
  if (!lines) return;
  for (const words of lines) {
    const line = document.createElement('div');
    line.textContent = words.join('  ');
    paper.append(line);
  }
  const result = inspect(lines.at(-1)).stack[0];
  if (result.kind === 'picture') addStamp(paper, result);
  else {
    const answer = document.createElement('div');
    answer.textContent = '= ' + result.value;
    paper.append(answer);
  }
}

export function addStamp(gallery, item) {
  const c = shapeCard(item);
  gallery.append(c);
  stamp(c, item.picture);
  return c;
}

export function evaluateLesson(lesson, order) {
  const frame = inspect(order);
  const item = frame.stack[0];
  const firstGap = order.indexOf(null);
  let solved = frame.done && (firstGap < 0 || !order.slice(firstGap).some(Boolean));
  const drawing = solved && item.kind === 'picture' ? item : null;
  let message = frame.error;
  if (lesson.target && solved) {
    solved = item.key === lesson.target;
    if (!solved) message = 'You made ' + item.expr.slice(1, -1) + '.';
  }
  return { frame, solved, message, drawing };
}

// Check whether the candidate can still become one expression using these magnets.
// Check grammar independently of the goals, including when a player swaps words.
export function placementError(lesson, candidate) {
  if (lesson === lessons[0]) {
    const orders = [
      ['Alex', 'ate', 'an apple'], ['an apple', 'ate', 'Alex'],
      ['Alex', 'an apple', 'ate'], ['an apple', 'Alex', 'ate'],
    ];
    const fits = orders.some(words => candidate.every((w, index) => !w || w === words[index]));
    return fits ? '' : 'The eater or the thing eaten comes first.';
  }
  const fits = board => {
    const gap = board.indexOf(null);
    const prefix = gap < 0 ? board : board.slice(0, gap);
    const frame = inspect(prefix);
    if (frame.error) return false;
    if (frame.done && (gap < 0 || !board.slice(gap).some(Boolean))) return true;
    if (gap < 0 || frame.stack.some(item => item.kind === 'picture')) return false;
    for (const w of lesson.words) {
      if (board.includes(w)) continue;
      const trial = [...board];
      trial[gap] = w;
      if (fits(trial)) return true;
    }
    return false;
  };
  if (fits(candidate)) return '';
  const gap = candidate.indexOf(null);
  const frame = inspect(gap < 0 ? candidate : candidate.slice(0, gap));
  if (frame.error) return frame.error;
  if (lesson.drawing) {
    if (frame.stack[0]?.kind === 'shape') return 'The color goes before the shape.';
    if (frame.stack.filter(item => item.kind === 'color').length > 1) return 'Draw needs one color. Try a shape here.';
    if (frame.stack.filter(item => item.kind === 'shape').length > 1) return 'Draw takes one shape.';
    return 'Leave room for the color, shape and draw.';
  }
  return 'These magnets need to leave one result. Try an operation here.';
}
