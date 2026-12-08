import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons, placementError, evaluateLesson } from '../src/lessons.js';

const [english, basic, modified, pebbles, , firstPuzzle] = lessons;

function board(lesson, words) {
  return [...words, ...Array(lesson.slots - words.length).fill(null)];
}

test('every prefix of a legal drawing or arithmetic expression can be placed', () => {
  for (const [lesson, words] of [
    [basic, ['gold', 'hexagon', 'draw']],
    [modified, ['blue', 'dark', 'hexagon', 'small', 'draw']],
    [modified, ['red', 'heart', 'jagged', 'small', 'draw']],
    [pebbles, ['2', '3', '−']],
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
    [modified, ['blue', 'heart', 'bright'], /directly after a color/],
    [modified, ['blue', 'large'], /directly after a shape/],
    [basic, ['gold', 'red'], /one color/],
    [pebbles, ['2', '×'], /two numbers/],
  ]) assert.match(placementError(lesson, board(lesson, words)), reason);
});

test('holes after editing can be filled if the remaining pieces still fit', () => {
  assert.equal(placementError(basic, [null, 'heart', 'draw']), '');
  assert.notEqual(placementError(basic, [null, 'blue', 'draw']), '');
  assert.equal(placementError(english, [null, 'Alex', 'ate']), '');
  assert.notEqual(placementError(english, [null, 'Alex', 'an apple']), '');
});

test('modifiers produce values immediately, drawing goals depend on the final picture', () => {
  const { frame, drawing } = evaluateLesson(modified, board(modified, ['blue', 'bright']));
  assert.equal(frame.results.get(1).label, 'bright blue');
  assert.equal(drawing, null);
  const completed = words => {
    const { drawing } = evaluateLesson(modified, board(modified, [...words, 'draw']));
    return modified.tasks.filter(task => task.matches(drawing)).map(task => task.label);
  };
  assert.deepEqual(completed(['gold', 'bright', 'heart']), ['A bright heart']);
  assert.deepEqual(completed(['blue', 'bright', 'dark', 'heart']), []);
  assert.deepEqual(completed(['red', 'circle', 'jagged']), ['A jagged circle']);
  assert.deepEqual(completed(['red', 'dark', 'hexagon', 'small']), ['A small dark hexagon']);
  assert.deepEqual(completed(['blue', 'hexagon']), []);
});
