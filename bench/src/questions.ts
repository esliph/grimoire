import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { z } from 'zod';
import type { BenchDocument } from './corpus.js';
import { sha256 } from './provenance.js';

const QuestionsSchema = z.object({
  authorship: z.object({
    written_by: z.string().min(1, 'authorship.written_by is required'),
    role: z.string().min(1, 'authorship.role is required: it is the authorship evidence of FR-0009'),
    date: z.string().min(1),
    consulted_documentation: z.boolean(),
  }),
  questions: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })),
});

const JudgmentsSchema = z.object({
  judgments: z.object({
    judged_by: z.string().min(1, 'judgments.judged_by is required'),
    role: z.string().min(1, 'judgments.role is required'),
    date: z.string().min(1),
    questions_sha256: z.string().min(1),
  }),
  correct_documents: z.record(z.string(), z.array(z.string().min(1))),
});

export type ReferenceQuestion = {
  id: string;
  text: string;
  correctDocuments: readonly string[];
};

export type QuestionSet = {
  authorship: { writtenBy: string; role: string; date: string; consultedDocumentation: boolean };
  judgments: { judgedBy: string; role: string; date: string };
  questionsDigest: string;
  questions: readonly ReferenceQuestion[];
};

const MIN_QUESTIONS = 30;
const MAX_QUESTIONS = 50;

function judgedDocuments(
  questionId: string,
  judged: Readonly<Record<string, readonly string[]>>,
  identities: ReadonlySet<string>,
): readonly string[] {
  const documents = judged[questionId] ?? [];
  if (documents.length === 0) {
    throw new Error(
      `question ${questionId} has no correct document; FR-0009 requires a known set for every question`,
    );
  }

  for (const identity of documents) {
    if (!identities.has(identity)) {
      throw new Error(
        `question ${questionId} cites the document "${identity}", which does not exist in the corpus`,
      );
    }
  }

  return documents;
}

export function validateSet(
  input: { questions: unknown; judgments: unknown; questionsDigest: string },
  corpus: readonly BenchDocument[],
): QuestionSet {
  const written = QuestionsSchema.parse(input.questions);
  const judged = JudgmentsSchema.parse(input.judgments);

  if (written.authorship.consulted_documentation) {
    throw new Error(
      'authorship.consulted_documentation is true: the writer consulted the documentation. ' +
        'Questions written with it in sight cancel out the vocabulary divergence under test (FR-0009) ' +
        'and measure the wrong thing.',
    );
  }

  if (judged.judgments.questions_sha256 !== input.questionsDigest) {
    throw new Error(
      `the judgments were recorded against another version of the questions ` +
        `(questions_sha256 ${judged.judgments.questions_sha256}, questions file ${input.questionsDigest}). ` +
        'Freeze the questions, then judge them (OD-0001).',
    );
  }

  if (written.questions.length < MIN_QUESTIONS || written.questions.length > MAX_QUESTIONS) {
    throw new Error(
      `the set has ${written.questions.length} questions; ` +
        `FR-0009 requires between ${MIN_QUESTIONS} and ${MAX_QUESTIONS}`,
    );
  }

  const identities = new Set(corpus.map((document) => document.identity));
  const seenIds = new Set<string>();
  const questions: ReferenceQuestion[] = [];
  for (const question of written.questions) {
    if (seenIds.has(question.id)) {
      throw new Error(`duplicate question identifier: ${question.id}`);
    }

    seenIds.add(question.id);
    questions.push({
      id: question.id,
      text: question.text,
      correctDocuments: judgedDocuments(question.id, judged.correct_documents, identities),
    });
  }

  return {
    authorship: {
      writtenBy: written.authorship.written_by,
      role: written.authorship.role,
      date: written.authorship.date,
      consultedDocumentation: written.authorship.consulted_documentation,
    },
    judgments: {
      judgedBy: judged.judgments.judged_by,
      role: judged.judgments.role,
      date: judged.judgments.date,
    },
    questionsDigest: input.questionsDigest,
    questions,
  };
}

export async function loadQuestions(
  paths: { questions: string; judgments: string },
  corpus: readonly BenchDocument[],
): Promise<QuestionSet> {
  const questionsBytes = await readFile(paths.questions);
  const judgmentsText = await readFile(paths.judgments, 'utf8');

  return validateSet(
    {
      questions: parse(questionsBytes.toString('utf8')),
      judgments: parse(judgmentsText),
      questionsDigest: sha256(questionsBytes),
    },
    corpus,
  );
}
