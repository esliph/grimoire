import { describe, expect, it } from 'vitest';
import { validateSet } from '../../../bench/src/questions.js';
import type { BenchDocument } from '../../../bench/src/corpus.js';

const corpus = ['a', 'b', 'c'].map(
  (identity): BenchDocument => ({
    identity,
    path: `${identity}.md`,
    title: identity,
    summary: '',
    type: null,
    tags: [],
    entities: [],
    audience: [],
    body: '',
  }),
);

const QUESTIONS_DIGEST = 'digest-of-the-frozen-questions';

const authorship = {
  written_by: 'Someone',
  role: 'Support analyst',
  date: '2026-09-20',
  consulted_documentation: false,
};

const judgments = {
  judged_by: 'Another person',
  role: 'Documentation author',
  date: '2026-09-22',
  questions_sha256: QUESTIONS_DIGEST,
};

type Question = { id: string; text: string };

const questions = (howMany: number): Question[] =>
  Array.from({ length: howMany }, (_, i) => ({
    id: `p${String(i + 1).padStart(3, '0')}`,
    text: `question ${i + 1}`,
  }));

const judgedAsA = (listing: readonly Question[]): Record<string, string[]> =>
  Object.fromEntries(listing.map((question) => [question.id, ['a']]));

const input = (
  listing: readonly Question[] = questions(30),
  overrides: {
    authorship?: typeof authorship;
    judgments?: typeof judgments;
    correctDocuments?: Record<string, string[]>;
  } = {},
) => ({
  questions: { authorship: overrides.authorship ?? authorship, questions: listing },
  judgments: {
    judgments: overrides.judgments ?? judgments,
    correct_documents: overrides.correctDocuments ?? judgedAsA(listing),
  },
  questionsDigest: QUESTIONS_DIGEST,
});

describe('validateSet', () => {
  it('accepts a well-formed set of 30 judged questions', () => {
    const set = validateSet(input(), corpus);

    expect(set.questions).toHaveLength(30);
    expect(set.questions[0]?.correctDocuments).toEqual(['a']);
    expect(set.authorship.role).toBe('Support analyst');
    expect(set.judgments.role).toBe('Documentation author');
  });

  it('rejects fewer than 30 questions', () => {
    expect(() => validateSet(input(questions(29)), corpus)).toThrow(/between 30 and 50/);
  });

  it('rejects more than 50 questions', () => {
    expect(() => validateSet(input(questions(51)), corpus)).toThrow(/between 30 and 50/);
  });

  it('rejects a question judged with an empty list of correct documents', () => {
    const listing = questions(30);
    const correctDocuments = { ...judgedAsA(listing), p001: [] };

    expect(() => validateSet(input(listing, { correctDocuments }), corpus)).toThrow(/p001.*no correct document/s);
  });

  it('rejects a question the judgement does not cover', () => {
    const listing = questions(30);
    const correctDocuments = judgedAsA(listing.slice(1));

    expect(() => validateSet(input(listing, { correctDocuments }), corpus)).toThrow(/p001.*no correct document/s);
  });

  it('rejects a correct document that does not exist in the corpus, naming the identity', () => {
    const listing = questions(30);
    const correctDocuments = { ...judgedAsA(listing), p001: ['nonexistent'] };

    expect(() => validateSet(input(listing, { correctDocuments }), corpus)).toThrow(/nonexistent/);
  });

  it('rejects a duplicate question identifier', () => {
    const listing = questions(30);
    listing[1] = { ...listing[1]!, id: 'p001' };

    expect(() => validateSet(input(listing), corpus)).toThrow(/duplicate question identifier: p001/);
  });

  it('rejects the set when the writer consulted the documentation (FR-0009)', () => {
    const consulted = { ...authorship, consulted_documentation: true };

    expect(() => validateSet(input(questions(30), { authorship: consulted }), corpus)).toThrow(
      /consulted the documentation/,
    );
  });

  it('rejects authorship with no declared role (FR-0009)', () => {
    const anonymous = { ...authorship, role: '' };

    expect(() => validateSet(input(questions(30), { authorship: anonymous }), corpus)).toThrow(/authorship\.role/);
  });

  it('rejects judgments recorded against another version of the questions (OD-0001)', () => {
    const stale = { ...judgments, questions_sha256: 'digest-of-an-earlier-version' };

    expect(() => validateSet(input(questions(30), { judgments: stale }), corpus)).toThrow(
      /another version of the questions/,
    );
  });

  it('rejects judgments with no declared role of the judge (OD-0001)', () => {
    const anonymous = { ...judgments, role: '' };

    expect(() => validateSet(input(questions(30), { judgments: anonymous }), corpus)).toThrow(/judgments\.role/);
  });

  it('accepts an identifier of letters, digits, hyphen and underscore', () => {
    const listing = questions(30).map((question, i) => (i === 0 ? { ...question, id: 'Q_1-a' } : question));

    expect(validateSet(input(listing), corpus).questions[0]?.id).toBe('Q_1-a');
  });

  it.each(['p|1', 'p 1', 'p.1', 'p(1)'])('rejects the question identifier %s', (id) => {
    const listing = questions(30).map((question, i) => (i === 0 ? { ...question, id } : question));

    expect(() => validateSet(input(listing), corpus)).toThrow(/question id/);
  });

  it.each(['Analyst (Maria)', 'Analyst | Maria', 'Analyst )'])(
    'rejects the authorship role %s, saying a role is not a name',
    (role) => {
      expect(() => validateSet(input(questions(30), { authorship: { ...authorship, role } }), corpus)).toThrow(
        /job title.*never a person's name/s,
      );
    },
  );

  it.each(['Author (Maria)', 'Author | Maria', 'Author )'])(
    'rejects the judgments role %s, saying a role is not a name',
    (role) => {
      expect(() => validateSet(input(questions(30), { judgments: { ...judgments, role } }), corpus)).toThrow(
        /job title.*never a person's name/s,
      );
    },
  );

  it('rejects judgments of questions that do not exist, listing every orphan identifier', () => {
    const listing = questions(30);
    const correctDocuments = { ...judgedAsA(listing), ghost1: ['a'], ghost2: ['b'] };

    expect(() => validateSet(input(listing, { correctDocuments }), corpus)).toThrow(/ghost1.*ghost2/s);
  });
});
