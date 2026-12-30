import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answerLettersToIndexes, sameIndexSet } from '../src/utils/answerSet.ts';
import { calculateQuizMarks } from '../src/utils/quizScore.ts';

const bank = JSON.parse(readFileSync(new URL('../src/data/gate-pyq-bank.json', import.meta.url), 'utf8'));

test('bank answers are arrays of distinct option letters', () => {
  for (const question of bank) {
    assert.ok(Array.isArray(question.correctAnswers), question.id);
    assert.ok(question.correctAnswers.length > 0, question.id);
    assert.equal(new Set(question.correctAnswers).size, question.correctAnswers.length, question.id);
    assert.ok(question.correctAnswers.every((letter) => /^[A-D]$/.test(letter)), question.id);
    assert.equal('correct' in question, false, question.id);
  }
});

for (const question of bank.filter((item) => item.type === 'MSQ')) {
  test(`${question.id}: only the exact set earns marks`, () => {
    const expected = answerLettersToIndexes(question.correctAnswers);
    const selections = Array.from({ length: 1 << question.options.length }, (_, mask) =>
      question.options.flatMap((_, index) => mask & (1 << index) ? [index] : []));
    selections.push([...expected, question.options.length]);
    for (const selected of selections) {
      const exact = selected.length === expected.length && expected.every((index) => selected.includes(index));
      const correct = sameIndexSet(selected, expected);
      assert.equal(correct, exact, `selection ${selected}`);
      const score = calculateQuizMarks([{ question, correct, skipped: false, untried: false }]);
      assert.equal(score.net, exact ? question.marks : 0, `selection ${selected}`);
      assert.equal(score.lost, 0);
    }
    assert.equal(sameIndexSet([...expected].reverse(), expected), true);
  });
}
