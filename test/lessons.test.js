import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons, sentenceGoals, adjacentLesson, placementError, evaluateLesson } from '../src/lessons.js';

const [english, basic, numbers, firstPuzzle] = lessons.filter(lesson => !lesson.reflection);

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

test('the first unlocked Next opens the verb-last screen before drawing', () => {
  for (const hasDiscovery of [() => false, () => true]) {
    const next = adjacentLesson(0, 1, hasDiscovery);
    assert.match(lessons[next].reflection, /German/);
    const drawing = adjacentLesson(next, 1, hasDiscovery);
    assert.equal(lessons[drawing].drawing, true);
    assert.equal(adjacentLesson(drawing, -1, hasDiscovery), next);
    assert.equal(adjacentLesson(next, -1, hasDiscovery), 0);
  }
});

test('drawing and number reflections follow a discovery and are skipped otherwise', () => {
  for (const [i, lesson] of lessons.entries()) {
    if (!lesson.requiresDiscovery) continue;
    const discovered = index => index === i - 1;
    assert.equal(adjacentLesson(i - 1, 1, discovered), i);
    assert.equal(adjacentLesson(i + 1, -1, discovered), i);
    assert.equal(adjacentLesson(i - 1, 1, () => false), i + 1);
    assert.equal(adjacentLesson(i + 1, -1, () => false), i - 1);
  }
  assert.equal(adjacentLesson(lessons.length - 1, 1, () => false), lessons.length);
});
