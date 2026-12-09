import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons, placementError, evaluateLesson } from '../src/lessons.js';

const [english, basic, numbers, firstPuzzle] = lessons.filter(lesson => !lesson.example);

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

test('each new activity is introduced by a working example', () => {
  const examples = lessons.filter(lesson => lesson.example);
  assert.equal(examples.length, 3);
  for (const { example } of examples) {
    const results = example.map(words => evaluateLesson({}, words).frame);
    assert.ok(results.every(frame => frame.done));
    assert.deepEqual(results.map(frame => frame.stack[0].label), Array(results.length).fill(results[0].stack[0].label));
  }
  assert.equal(numbers.words.includes('2'), true);
  assert.ok(lessons.every(lesson => !lesson.words?.includes('bright')));
});
