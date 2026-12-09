import { inspect } from './machine.ts';
import { stamp } from './art.ts';

// English allows both subject–verb–object and fronted object–subject–verb.
// Each pair gives the physical slots for “who?” and “what?”, in that order.
export function roles(board) {
  if (board[1] === 'ate') return [0, 2];
  if (board[2] === 'ate') return [1, 0];
  return [];
}

export const sentenceGoals = [
  { label: 'Perverse order', matches: board => board[2] === 'ate' },
  { label: 'Perverse consumption', matches: board => board[roles(board)[0]] === 'an apple' },
];

const artWords = ['red', 'heart', 'blue', 'draw', 'circle', 'gold', 'hexagon'];
const mathWords = ['3', '×', '1', '÷', '4', '+', '0', '−', '2'];
function expressionTask(label, solution) {
  const key = inspect(solution).stack[0].key;
  return { label, matches: item => item.key === key };
}
const arithmeticTasks = [
  expressionTask('2 + 3', ['2', '3', '+']),
  expressionTask('1 − 4', ['1', '4', '−']),
];
// A target describes the picture on the paper. Other valid pictures still draw.
const basicDrawings = [
  { label: 'A red heart', matches: item => item.label === 'red heart' },
  { label: 'A blue circle', matches: item => item.label === 'blue circle' },
];
export const lessons = [
  { title: 'Can we find a better word order?', card: 'opening' },
  { title: 'Can you rearrange this sentence?', sentence: true, words: ['Alex', 'ate', 'an apple'], slots: 3 },
  { title: 'Where does the verb go?', card: 'languages' },
  { title: 'Let’s speak Polish…', card: 'notation' },
  { title: 'What can you make with three magnets?', words: mathWords, slots: 3, tasks: arithmeticTasks },
  {
    title: 'Which operation comes first?', puzzle: true,
    words: ['8', '+', '4', '×', '1', '−', '3', '÷', '+', '2'], slots: 5,
    tasks: [
      expressionTask('(8 − 3) × 2', ['8', '3', '−', '2', '×']),
      expressionTask('8 − (3 × 2)', ['8', '3', '2', '×', '−']),
    ],
  },
  {
    title: 'Which result do you need next?', puzzle: true,
    words: ['5', '÷', '2', '+', '9', '×', '6', '−', '+', '8', '3', '1'], slots: 7,
    tasks: [
      expressionTask('(9 − 5) × (3 + 2)', ['9', '5', '−', '3', '2', '+', '×']),
      expressionTask('9 + 8 ÷ (2 + 6)', ['9', '8', '2', '6', '+', '÷', '+']),
    ],
  },
  { title: 'What else can an operator do?', card: 'beyond-numbers' },
  { title: 'What can you draw?', prompt: 'Put the verb last.', words: artWords, slots: 3, drawing: true, tasks: basicDrawings },
  { title: 'PostScript on paper', card: 'postscript' },
  { title: 'Thanks for playing!', finish: true },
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
    const rounded = Number(item.value.toFixed(3));
    const digits = String(rounded).replace('-', '−');
    number.textContent = rounded === item.value ? digits : '≈' + digits;
    surface.append(number);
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
  const complete = frame.done && (firstGap < 0 || !order.slice(firstGap).some(Boolean));
  const drawing = complete && item.kind === 'picture' ? item : null;
  const task = complete ? lesson.tasks.find(task => task.matches(item)) : undefined;
  const message = lesson.puzzle && complete && !task
    ? 'You made ' + item.expr.slice(1, -1) + '.'
    : frame.error;
  return { frame, task, message, drawing };
}

// Check whether the candidate can still become one expression using these magnets.
// Check grammar independently of the goals, including when a player swaps words.
export function placementError(lesson, candidate) {
  if (lesson.sentence) {
    const orders = [
      ['Alex', 'ate', 'an apple'], ['an apple', 'ate', 'Alex'],
      ['Alex', 'an apple', 'ate'], ['an apple', 'Alex', 'ate'],
    ];
    const fits = orders.some(words => candidate.every((w, index) => !w || w === words[index]));
    return fits ? '' : 'The eater or the thing eaten comes first.';
  }
  const remaining = [...lesson.words];
  for (const word of candidate) {
    if (word === null) continue;
    const index = remaining.indexOf(word);
    if (index < 0) return 'That magnet is already in use.';
    remaining.splice(index, 1);
  }
  const fits = (board, available) => {
    const gap = board.indexOf(null);
    const prefix = gap < 0 ? board : board.slice(0, gap);
    const frame = inspect(prefix);
    if (frame.error) return false;
    if (frame.done && (gap < 0 || !board.slice(gap).some(Boolean))) return true;
    if (gap < 0 || frame.stack.some(item => item.kind === 'picture')) return false;
    for (const w of new Set(available)) {
      const trial = [...board];
      trial[gap] = w;
      const rest = [...available];
      rest.splice(rest.indexOf(w), 1);
      if (fits(trial, rest)) return true;
    }
    return false;
  };
  if (fits(candidate, remaining)) return '';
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
