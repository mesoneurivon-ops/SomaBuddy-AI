import type { Subject } from "./subjects";

export function buildSubjectAwareQuery(subject: Subject | null, query: string) {
  const context = subject
    ? `CURRENT LEARNING SUBJECT: ${subject}.

The student has selected ${subject} as their current learning subject. Prioritize it when relevant, and provide subject-specific explanations, examples, exercises, and quizzes when helpful. If the student explicitly asks to switch to another subject, follow the most recent request and use that subject as the learning context. Do not force ${subject} onto unrelated questions.`
    : `CURRENT LEARNING SUBJECT: None (no subject selected).

Answer based on the student's question and conversation context. If the student explicitly identifies or switches to a subject, use that subject as the learning context until they change it again. Do not carry over a selected subject from another conversation.`;

  return `${context}\n\nStudent's message:\n${query}`;
}
