import type { GradeLevelOption } from "@/lib/lesson-grade-levels";

export type GeneratedMcq = {
  prompt: string;
  choices: [string, string, string, string];
  correctIndex: number;
};

export type LessonGroupContext = {
  groupName: string;
  groupDescription?: string | null;
};

const WRONG_POOL = [
  "An idea that was not discussed in this lesson",
  "A detail from homework in another class",
  "The opposite of what the lesson materials describe",
  "A topic that will be covered in a future unit only",
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function uniqueStrings(items: string[], minLen = 3, max = 24): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const s = raw.trim().replace(/\s+/g, " ");
    if (s.length < minLen || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    out.push(s.length > 140 ? `${s.slice(0, 137)}…` : s);
    if (out.length >= max) break;
  }
  return out;
}

function extractSentences(rundown: string): string[] {
  return uniqueStrings(
    rundown.split(/[.!?\n]+/).map((s) => s.trim()),
    20,
    16,
  );
}

function extractBullets(rundown: string): string[] {
  const lines = rundown.split(/\n+/);
  const bullets: string[] = [];
  for (const line of lines) {
    const m = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (m?.[1]) bullets.push(m[1].trim());
  }
  return uniqueStrings(bullets, 8, 14);
}

function extractVocabulary(rundown: string): { term: string; definition: string }[] {
  const pairs: { term: string; definition: string }[] = [];
  const patterns = [
    /^(.{2,60}?)\s*[-–—:]\s*(.{10,200})$/i,
    /^(.{2,40}?)\s+(?:is|are|means|refers to)\s+(.{10,200})$/i,
  ];
  for (const line of rundown.split(/\n+/)) {
    const trimmed = line.trim();
    for (const re of patterns) {
      const m = trimmed.match(re);
      if (m?.[1] && m[2]) {
        pairs.push({ term: m[1].trim(), definition: m[2].trim() });
        break;
      }
    }
  }
  return pairs.slice(0, 10);
}

function gradePhrase(grade: GradeLevelOption): string {
  if (grade.includes("6th")) return "sixth-grade";
  if (grade.includes("7th")) return "seventh-grade";
  if (grade.includes("8th")) return "eighth-grade";
  if (grade === "K-2") return "early elementary";
  if (grade === "3-5") return "upper elementary";
  return grade.toLowerCase();
}

function withCorrectIndex(
  correct: string,
  pool: string[],
  fallbackWrong: string[],
): GeneratedMcq {
  const distractors = uniqueStrings(
    pool.filter((p) => p.toLowerCase() !== correct.toLowerCase()),
    4,
    12,
  );
  while (distractors.length < 3) {
    const fb = fallbackWrong.find(
      (w) =>
        w.toLowerCase() !== correct.toLowerCase() &&
        !distractors.some((d) => d.toLowerCase() === w.toLowerCase()),
    );
    distractors.push(fb ?? "Content from a different unit or subject");
  }
  const shuffled = shuffle([correct, ...distractors.slice(0, 3)]);
  const correctIndex = shuffled.findIndex(
    (c) => c.toLowerCase() === correct.toLowerCase(),
  );
  return {
    prompt: "",
    choices: [shuffled[0]!, shuffled[1]!, shuffled[2]!, shuffled[3]!],
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
  };
}

/**
 * Builds 6–10 multiple-choice questions from a teacher rundown (no external API).
 */
export function generateLessonQuestionsFromRundown(
  gradeLevel: GradeLevelOption,
  rundown: string,
  groupContext: LessonGroupContext,
): GeneratedMcq[] {
  const trimmed = rundown.trim();
  const sentences = extractSentences(trimmed);
  const bullets = extractBullets(trimmed);
  const vocabulary = extractVocabulary(trimmed);
  const conceptPool = uniqueStrings([...bullets, ...sentences], 8, 20);
  const grade = gradePhrase(gradeLevel);
  const section = groupContext.groupName;
  const questions: GeneratedMcq[] = [];

  if (sentences[0]) {
    const q = withCorrectIndex(sentences[0], conceptPool, WRONG_POOL);
    q.prompt = `(${grade}) For section "${section}", which statement best describes a main idea from this lesson?`;
    questions.push(q);
  }

  for (const { term, definition } of vocabulary.slice(0, 4)) {
    const q = withCorrectIndex(definition, conceptPool, WRONG_POOL);
    q.prompt = `(${grade}) What is the best definition or description of "${term}" in this lesson?`;
    questions.push(q);
  }

  for (const point of bullets.slice(0, 4)) {
    if (questions.length >= 9) break;
    const q = withCorrectIndex(point, conceptPool, WRONG_POOL);
    q.prompt = `(${grade}) Which point is included in today's lesson rundown for "${section}"?`;
    questions.push(q);
  }

  for (const sentence of sentences.slice(1, 5)) {
    if (questions.length >= 10) break;
    const q = withCorrectIndex(sentence, conceptPool, WRONG_POOL);
    q.prompt = `(${grade}) According to your lesson materials, which statement is accurate?`;
    const key = q.choices.join("|");
    if (!questions.some((x) => x.choices.join("|") === key)) {
      questions.push(q);
    }
  }

  if (groupContext.groupDescription?.trim()) {
    const desc = groupContext.groupDescription.trim();
    const q = withCorrectIndex(desc, conceptPool, WRONG_POOL);
    q.prompt = `(${grade}) Which description matches the purpose of section "${section}"?`;
    questions.push(q);
  }

  const fallbackConcepts =
    conceptPool.length > 0 ? conceptPool : [trimmed.slice(0, 120)];
  let fi = 0;
  while (questions.length < 6 && fi < fallbackConcepts.length) {
    const concept = fallbackConcepts[fi]!;
    fi++;
    const q = withCorrectIndex(concept, conceptPool, WRONG_POOL);
    q.prompt = `(${grade}) Which option is supported by this lesson's content for "${section}"?`;
    const key = q.choices.join("|");
    if (!questions.some((x) => x.choices.join("|") === key)) {
      questions.push(q);
    }
  }

  return questions.slice(0, 10).map((q) => ({
    ...q,
    prompt: q.prompt.trim(),
  }));
}
