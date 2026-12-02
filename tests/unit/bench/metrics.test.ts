import { describe, expect, it } from 'vitest';
import { aggregate, meanAcrossRuns, measureQuestion } from '../../../bench/src/metrics.js';

const results = (...identities: string[]) =>
  identities.map((identity, i) => ({ identity, score: 100 - i }));

describe('measureQuestion', () => {
  it('recall@5 is the fraction of correct documents among the first five', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a', 'b'] },
      results('z', 'a', 'y', 'x', 'w', 'b'),
    );

    // 'a' is in the first five; 'b' is in the sixth position.
    expect(metric.recall[5]).toBe(0.5);
    expect(metric.recall[10]).toBe(1);
  });

  it('precision@k has k as the denominator, not the number of results returned', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a'] },
      results('a', 'z'),
    );

    // One correct document within the five-cutoff: 1/5, and not 1/2.
    expect(metric.precision[5]).toBeCloseTo(0.2);
    expect(metric.precision[10]).toBeCloseTo(0.1);
  });

  it('an empty result produces zero recall and precision, not an error', () => {
    const metric = measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a'] }, []);

    expect(metric.recall[5]).toBe(0);
    expect(metric.precision[5]).toBe(0);
  });

  it('recall is 1 when every correct document appears within the cutoff', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a', 'b'] },
      results('a', 'b'),
    );

    expect(metric.recall[5]).toBe(1);
  });

  it('records the retrieved identifiers, in order', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a'] },
      results('b', 'a'),
    );

    expect(metric.retrieved).toEqual(['b', 'a']);
  });

  it('a duplicate in the result does not inflate recall', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a', 'b'] },
      results('a', 'a', 'a'),
    );

    expect(metric.recall[5]).toBe(0.5);
  });
});

describe('aggregate', () => {
  it('aggregates by mean across questions, not over question-document pairs (FR-0009)', () => {
    // The first question has 4 correct documents and hits half of them; the
    // second has 1 and misses. Mean across questions = 0.25. Mean over pairs
    // would be 0.4.
    const perQuestion = [
      measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a', 'b', 'c', 'd'] }, results('a', 'b')),
      measureQuestion({ id: 'p2', text: 'y', correctDocuments: ['e'] }, results('z')),
    ];

    expect(aggregate(perQuestion).recall[5]).toBeCloseTo(0.25);
  });

  it('lists by name the questions with recall@5 of zero', () => {
    const perQuestion = [
      measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a'] }, results('a')),
      measureQuestion({ id: 'p2', text: 'y', correctDocuments: ['b'] }, results('z')),
    ];

    expect(aggregate(perQuestion).failedQuestions).toEqual(['p2']);
  });

  it('aggregates an empty set as zero, without dividing by zero', () => {
    expect(aggregate([]).recall[5]).toBe(0);
  });
});

describe('meanAcrossRuns', () => {
  it('averages each question over the rewrite repetitions', () => {
    const question = { id: 'p1', text: 'x', correctDocuments: ['a'] };
    const runs = [[measureQuestion(question, results('a'))], [measureQuestion(question, results('z'))]];

    const [averaged] = meanAcrossRuns(runs);

    expect(averaged?.recall[5]).toBe(0.5);
  });

  it('refuses repetitions that do not list the same questions in the same order', () => {
    const runs = [
      [measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a'] }, results('a'))],
      [measureQuestion({ id: 'p2', text: 'y', correctDocuments: ['a'] }, results('a'))],
    ];

    expect(() => meanAcrossRuns(runs)).toThrow(/p2/);
  });
});
