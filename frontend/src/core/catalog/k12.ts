// Frontend-bundled snapshot of the canonical catalog under knowledge/catalog/k12_textbooks.
// Keep this module as the boundary so a later backend database API can replace JSON imports.
import catalogData from "./data/k12_textbook_catalog.json";
import chapterIndexData from "./data/k12_textbook_chapter_index.json";
import chaptersData from "./data/k12_textbook_chapters.json";

export type K12Textbook = {
  textbook_id: string;
  stage: string;
  grade: string;
  subject: string;
  textbook_version: string;
  textbook_name: string;
  publisher: string;
  volume_label: string;
  source_row: number;
  source_file: string;
};

export type K12Chapter = {
  chapter_id: string;
  textbook_id: string;
  chapter_order: number;
  chapter_title: string;
  source_row: number;
  source_file: string;
  stage: string;
  grade: string;
  subject: string;
  textbook_version: string;
  textbook_name: string;
  publisher: string;
  source_stage: string;
  source_grade: string;
  source_textbook_version: string;
  source_textbook_name: string;
  normalized_source_textbook_name: string;
  match_status: string;
  match_confidence: string;
};

export type K12ChapterIndexEntry = {
  textbook_id: string;
  stage: string;
  grade: string;
  subject: string;
  textbook_version: string;
  textbook_name: string;
  publisher: string;
  chapter_count: number;
  chapter_file: string;
  source_textbook_version: string;
  source_textbook_name: string;
  match_status: string;
  match_confidence: string;
};

export type TeachingAssignment = {
  id: string;
  stage: string;
  grade: string;
  subject: string;
  textbookVersion: string;
  textbookId: string;
  textbookName: string;
};

type CatalogPayload = {
  records: K12Textbook[];
};

type ChaptersPayload = {
  records: K12Chapter[];
};

type ChapterIndexPayload = {
  textbooks: K12ChapterIndexEntry[];
};

export type K12TextbookFilter = Partial<{
  stage: string;
  grade: string;
  subject: string;
  textbookVersion: string;
}>;

export const K12_TEXTBOOKS = (catalogData as CatalogPayload).records;
export const K12_CHAPTERS = (chaptersData as ChaptersPayload).records;
export const K12_CHAPTER_INDEX = (chapterIndexData as ChapterIndexPayload)
  .textbooks;

const CHAPTERS_BY_TEXTBOOK_ID = new Map<string, K12Chapter[]>();
for (const chapter of K12_CHAPTERS) {
  const current = CHAPTERS_BY_TEXTBOOK_ID.get(chapter.textbook_id) ?? [];
  current.push(chapter);
  CHAPTERS_BY_TEXTBOOK_ID.set(chapter.textbook_id, current);
}

for (const chapters of CHAPTERS_BY_TEXTBOOK_ID.values()) {
  chapters.sort((a, b) => a.chapter_order - b.chapter_order);
}

export function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "zh-Hans-CN"),
  );
}

export function getStageForGrade(grade: string): string {
  if (/^[1-6]年级$/.test(grade)) {
    return "小学";
  }
  if (/^[7-9]年级$/.test(grade)) {
    return "初中";
  }
  if (/^高[一二三]$/.test(grade)) {
    return "高中";
  }
  return "";
}

export function getTextbooks(filter: K12TextbookFilter = {}): K12Textbook[] {
  return K12_TEXTBOOKS.filter((textbook) => {
    if (filter.stage && textbook.stage !== filter.stage) return false;
    if (filter.grade && textbook.grade !== filter.grade) return false;
    if (filter.subject && textbook.subject !== filter.subject) return false;
    if (
      filter.textbookVersion &&
      textbook.textbook_version !== filter.textbookVersion
    ) {
      return false;
    }
    return true;
  });
}

export function getTextbookById(textbookId: string): K12Textbook | undefined {
  return K12_TEXTBOOKS.find((textbook) => textbook.textbook_id === textbookId);
}

export function getChaptersByTextbookId(textbookId: string): K12Chapter[] {
  return CHAPTERS_BY_TEXTBOOK_ID.get(textbookId) ?? [];
}

export function getStages(): string[] {
  return uniqueSorted(K12_TEXTBOOKS.map((textbook) => textbook.stage));
}

export function getGrades(stage?: string): string[] {
  return uniqueSorted(
    K12_TEXTBOOKS.filter((textbook) => !stage || textbook.stage === stage).map(
      (textbook) => textbook.grade,
    ),
  );
}

export function getSubjects(filter: Pick<K12TextbookFilter, "stage" | "grade">) {
  return uniqueSorted(getTextbooks(filter).map((textbook) => textbook.subject));
}

export function getTextbookVersions(
  filter: Pick<K12TextbookFilter, "stage" | "grade" | "subject">,
) {
  return uniqueSorted(
    getTextbooks(filter).map((textbook) => textbook.textbook_version),
  );
}

export function getStageSubjectOptions(assignments: TeachingAssignment[]) {
  const source =
    assignments.length > 0
      ? assignments.map((assignment) => ({
          stage: assignment.stage,
          subject: assignment.subject,
        }))
      : K12_TEXTBOOKS;

  return uniqueSorted(
    source
      .filter((item) => item.stage && item.subject)
      .map((item) => `${item.stage}${item.subject}`),
  );
}

export function parseStageSubject(stageSubject: string) {
  const stage = /小学|初中|高中/.exec(stageSubject)?.[0] ?? "";
  const subject = stageSubject.replace(stage, "");
  return { stage, subject };
}

export function findTextbookForDraft(
  textbookId: string,
  textbookName: string,
  filter: K12TextbookFilter,
): K12Textbook | undefined {
  if (textbookId) {
    return getTextbookById(textbookId);
  }

  return getTextbooks(filter).find(
    (textbook) => textbook.textbook_name === textbookName,
  );
}
