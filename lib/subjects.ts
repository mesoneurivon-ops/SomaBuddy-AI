export const SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
  "Kiswahili",
  "Computer Science",
  "History",
  "Geography",
  "Philosophy",
  "Languages",
  "Business",
  "Business Studies",
  "Engineering",
  "Arts",
  "Other subjects",
] as const;

export type Subject = (typeof SUBJECTS)[number];

export function isSubject(value: unknown): value is Subject {
  return typeof value === "string" && SUBJECTS.some((subject) => subject === value);
}
