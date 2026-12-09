import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons, sentenceGoals, placementError, evaluateLesson } from '../src/lessons.js';
import { inspect, operations } from '../src/machine.ts';

const [english, numbers, firstPuzzle, advanced, basic] = lessons.filter(lesson => lesson.words);

function board(lesson, words) {
  return [...words, ...Array(lesson.slots - words.length).fill(null)];
}

test('every prefix of a legal drawing or arithmetic expression can be placed', () => {
  for (const [lesson, words] of [
    [basic, ['gold', 'hexagon', 'draw']],
    [numbers, ['2', '3', '−']],
    [firstPuzzle, ['8', '3', '2', '×', '−']], // Valid, even on the other bracket challenge.
  ]) {
    for (let n = 1; n <= words.length; n++) {
      assert.equal(placementError(lesson, board(lesson, words.slice(0, n))), '');
    }
  }
});

test('rejects wrong input types and unfinished expressions that cannot fit', () => {
  for (const [lesson, words, reason] of [
    [english, ['ate'], /first/],
    [basic, ['heart'], /color goes before/],
    [basic, ['gold', 'red'], /one color/],
    [numbers, ['2', '×'], /two numbers/],
  ]) assert.match(placementError(lesson, board(lesson, words)), reason);
});

test('holes after editing can be filled if the remaining pieces still fit', () => {
  assert.equal(placementError(basic, [null, 'heart', 'draw']), '');
  assert.notEqual(placementError(basic, [null, 'blue', 'draw']), '');
  assert.equal(placementError(english, [null, 'Alex', 'ate']), '');
  assert.notEqual(placementError(english, [null, 'Alex', 'an apple']), '');
});

test('only finished pictures count toward drawing goals', () => {
  assert.equal(evaluateLesson(basic, board(basic, ['red', 'heart'])).drawing, null);
  const completed = words => {
    const { drawing } = evaluateLesson(basic, board(basic, [...words, 'draw']));
    return basic.tasks.filter(task => task.matches(drawing)).map(task => task.label);
  };
  assert.deepEqual(completed(['red', 'heart']), ['A red heart']);
  assert.deepEqual(completed(['blue', 'circle']), ['A blue circle']);
  assert.deepEqual(completed(['gold', 'hexagon']), []);
});

test('the two sentence goals can be discovered separately or together', () => {
  for (const [words, expected] of [
    [['Alex', 'ate', 'an apple'], [false, false]],
    [['an apple', 'Alex', 'ate'], [true, false]],
    [['an apple', 'ate', 'Alex'], [false, true]],
    [['Alex', 'an apple', 'ate'], [true, true]],
  ]) assert.deepEqual(sentenceGoals.map(goal => goal.matches(words)), expected);
});

test('arithmetic precedes the single drawing activity, with two distinct grouping puzzles', () => {
  assert.deepEqual(lessons.map(stage => stage.card ?? (stage.finish ? 'thanks' : 'task')), [
    'opening', 'task', 'languages', 'notation', 'task',
    'task', 'task', 'beyond-numbers', 'task', 'postscript', 'thanks',
  ]);
  assert.equal(english.sentence, true);
  assert.equal(numbers.slots, 3);
  assert.equal(basic.drawing, true);
  assert.deepEqual([numbers, firstPuzzle, advanced, basic].map(lesson => lesson.tasks.length), [2, 2, 2, 2]);
});

test('each grouping puzzle has two independently achievable expressions', () => {
  for (const [lesson, words, expected] of [
    [firstPuzzle, ['8','3','−','2','×'], '(8 − 3) × 2'],
    [firstPuzzle, ['8','3','2','×','−'], '8 − (3 × 2)'],
    [advanced, ['9','5','−','3','2','+','×'], '(9 − 5) × (3 + 2)'],
    [advanced, ['9','8','2','6','+','÷','+'], '9 + 8 ÷ (2 + 6)'],
  ]) {
    for (let n = 1; n <= words.length; n++) {
      assert.equal(placementError(lesson, board(lesson, words.slice(0, n))), '');
    }
    assert.equal(evaluateLesson(lesson, words).task.label, expected);
  }
  const other = evaluateLesson(firstPuzzle, ['8','3','×','2','−']);
  assert.equal(other.task, undefined);
  assert.match(other.message, /You made/);
});

test('spare magnets allow repeated addition up to the number of copies on the fridge', () => {
  for (const lesson of [firstPuzzle, advanced]) {
    assert.ok(lesson.words.length > lesson.slots);
    assert.equal(placementError(lesson, board(lesson, ['8','3','+','2','+'])), '');
  }
  assert.match(placementError(advanced, ['9','5','+','3','+','2','+']), /already in use/);
});

test('the arithmetic checklist respects operand order for subtraction', () => {
  const checked = words => {
    const { frame } = evaluateLesson(numbers, words);
    return numbers.tasks.filter(task => task.matches(frame.stack[0])).map(task => task.label);
  };
  assert.deepEqual(checked(['2', '3', '+']), ['2 + 3']);
  assert.deepEqual(checked(['3', '2', '+']), ['2 + 3']);
  assert.deepEqual(checked(['1', '4', '−']), ['1 − 4']);
  assert.deepEqual(checked(['4', '1', '−']), []);
  assert.deepEqual(checked(['3', '2', '×']), []);
});

test('division keeps operand order, accepts zero as a numerator, and rejects a zero divisor', () => {
  for (const [a, b, result] of [['1', '4', 0.25], ['4', '1', 4], ['0', '2', 0]]) {
    const words = [a, b, '÷'];
    assert.ok(words.every(word => numbers.words.includes(word)));
    assert.equal(placementError(numbers, words), '');
    assert.equal(inspect(words).stack[0].value, result);
  }
  assert.match(placementError(numbers, ['4', '0', '÷']), /division by zero/i);
});

test('arithmetic sockets read a then b in operand order', () => {
  for (const operator of operations) {
    const frame = inspect(['3', '2', operator]);
    assert.deepEqual(frame.sockets.get(2).map(port => [port.label, port.item.value]), [
      ['a', 3], ['b', 2],
    ]);
  }
});
