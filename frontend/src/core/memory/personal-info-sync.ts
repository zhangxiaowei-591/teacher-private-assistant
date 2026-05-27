import type { LocalSettings } from "@/core/settings";

import {
  createMemoryFact,
  deleteMemoryFact,
  loadMemory,
  updateMemoryFact,
} from "./api";
import type { MemoryFact, UserMemory } from "./types";

export const TEACHER_PROFILE_MEMORY_CATEGORY = "teacher_profile";
export const TEACHER_PROFILE_MEMORY_PREFIX = "教师个人信息：";

type PersonalInfo = LocalSettings["personalInfo"];

function formatTeachingAssignment(
  assignment: PersonalInfo["teachingAssignments"][number],
): string | null {
  const textbook =
    assignment.textbookVersion || assignment.textbookName
      ? `${assignment.textbookVersion}${assignment.textbookName ? `《${assignment.textbookName}》` : ""}`
      : "";
  const parts = [
    assignment.stage,
    assignment.grade,
    assignment.subject,
    textbook,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" ") : null;
}

export function buildPersonalInfoMemoryContent(
  personalInfo: PersonalInfo,
): string {
  const username = personalInfo.username.trim() || "未填写";
  const school = personalInfo.school.trim() || "未填写";
  const assignments = personalInfo.teachingAssignments
    .map(formatTeachingAssignment)
    .filter((item): item is string => Boolean(item));
  const assignmentText =
    assignments.length > 0 ? assignments.join("；") : "未填写";

  return [
    `${TEACHER_PROFILE_MEMORY_PREFIX}用户名：${username}；学校：${school}；任课信息：${assignmentText}。`,
    "该信息来自设置页“个人信息”，是教师画像和默认填充来源；当用户在当前对话、场景表单或任务要求中明确选择其它学段、学科、教材、章节或主题时，以当前请求为准，不要因个人信息不一致而质疑或打断用户任务。",
  ].join("");
}

function isManagedTeacherProfileFact(fact: MemoryFact): boolean {
  return (
    fact.category === TEACHER_PROFILE_MEMORY_CATEGORY ||
    fact.content.startsWith(TEACHER_PROFILE_MEMORY_PREFIX)
  );
}

function findManagedTeacherProfileFacts(memory: UserMemory): MemoryFact[] {
  return memory.facts.filter(isManagedTeacherProfileFact);
}

export async function syncPersonalInfoToMemory(
  personalInfo: PersonalInfo,
): Promise<UserMemory> {
  const content = buildPersonalInfoMemoryContent(personalInfo);
  const memory = await loadMemory();
  const managedFacts = findManagedTeacherProfileFacts(memory);
  const [primaryFact, ...duplicateFacts] = managedFacts;

  let updatedMemory = primaryFact
    ? await updateMemoryFact(primaryFact.id, {
        content,
        category: TEACHER_PROFILE_MEMORY_CATEGORY,
        confidence: 1,
      })
    : await createMemoryFact({
        content,
        category: TEACHER_PROFILE_MEMORY_CATEGORY,
        confidence: 1,
      });

  for (const duplicateFact of duplicateFacts) {
    updatedMemory = await deleteMemoryFact(duplicateFact.id);
  }

  return updatedMemory;
}
