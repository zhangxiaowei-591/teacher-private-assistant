import { beforeEach, expect, test, vi } from "vitest";

import {
  TEACHER_PROFILE_MEMORY_CATEGORY,
  buildPersonalInfoMemoryContent,
  syncPersonalInfoToMemory,
} from "@/core/memory/personal-info-sync";
import type { UserMemory } from "@/core/memory/types";
import type { LocalSettings } from "@/core/settings";

const memoryApi = vi.hoisted(() => ({
  loadMemory: vi.fn(),
  createMemoryFact: vi.fn(),
  updateMemoryFact: vi.fn(),
  deleteMemoryFact: vi.fn(),
}));

vi.mock("@/core/memory/api", () => ({
  loadMemory: memoryApi.loadMemory,
  createMemoryFact: memoryApi.createMemoryFact,
  updateMemoryFact: memoryApi.updateMemoryFact,
  deleteMemoryFact: memoryApi.deleteMemoryFact,
}));

function createMemory(facts: UserMemory["facts"] = []): UserMemory {
  return {
    version: "1.0",
    lastUpdated: "2026-05-23T00:00:00Z",
    user: {
      workContext: { summary: "", updatedAt: "" },
      personalContext: { summary: "", updatedAt: "" },
      topOfMind: { summary: "", updatedAt: "" },
    },
    history: {
      recentMonths: { summary: "", updatedAt: "" },
      earlierContext: { summary: "", updatedAt: "" },
      longTermBackground: { summary: "", updatedAt: "" },
    },
    facts,
  };
}

const personalInfo: LocalSettings["personalInfo"] = {
  username: "守之",
  school: "示例学校",
  teachingAssignments: [
    {
      id: "assignment-1",
      stage: "小学",
      grade: "2年级",
      subject: "数学",
      textbookVersion: "人教版",
      textbookId: "tb_math_2_1",
      textbookName: "数学 二年级上册",
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

test("formats personal info as a single authoritative teacher-profile fact", () => {
  const content = buildPersonalInfoMemoryContent(personalInfo);

  expect(content).toContain("教师个人信息：用户名：守之");
  expect(content).toContain("学校：示例学校");
  expect(content).toContain("小学 2年级 数学 人教版《数学 二年级上册》");
  expect(content).toContain("默认填充来源");
  expect(content).toContain("以当前请求为准");
  expect(content).toContain("不要因个人信息不一致而质疑或打断用户任务");
});

test("creates a managed teacher-profile memory fact when none exists", async () => {
  const updatedMemory = createMemory([
    {
      id: "fact_created",
      content: "created",
      category: TEACHER_PROFILE_MEMORY_CATEGORY,
      confidence: 1,
      createdAt: "2026-05-23T00:00:00Z",
      source: "manual",
    },
  ]);
  memoryApi.loadMemory.mockResolvedValue(createMemory());
  memoryApi.createMemoryFact.mockResolvedValue(updatedMemory);

  await expect(syncPersonalInfoToMemory(personalInfo)).resolves.toBe(
    updatedMemory,
  );

  expect(memoryApi.createMemoryFact).toHaveBeenCalledWith({
    content: buildPersonalInfoMemoryContent(personalInfo),
    category: TEACHER_PROFILE_MEMORY_CATEGORY,
    confidence: 1,
  });
  expect(memoryApi.updateMemoryFact).not.toHaveBeenCalled();
});

test("updates the existing teacher-profile fact and removes only managed duplicates", async () => {
  const memory = createMemory([
    {
      id: "fact_keep",
      content: "普通对话记忆",
      category: "context",
      confidence: 0.8,
      createdAt: "2026-05-23T00:00:00Z",
      source: "conversation",
    },
    {
      id: "fact_profile_primary",
      content: "教师个人信息：旧画像",
      category: TEACHER_PROFILE_MEMORY_CATEGORY,
      confidence: 1,
      createdAt: "2026-05-23T00:00:00Z",
      source: "manual",
    },
    {
      id: "fact_profile_duplicate",
      content: "教师个人信息：重复旧画像",
      category: "context",
      confidence: 1,
      createdAt: "2026-05-23T00:00:00Z",
      source: "manual",
    },
  ]);
  const updatedMemory = createMemory(memory.facts.slice(0, 2));
  const dedupedMemory = createMemory(memory.facts.slice(0, 1));

  memoryApi.loadMemory.mockResolvedValue(memory);
  memoryApi.updateMemoryFact.mockResolvedValue(updatedMemory);
  memoryApi.deleteMemoryFact.mockResolvedValue(dedupedMemory);

  await expect(syncPersonalInfoToMemory(personalInfo)).resolves.toBe(
    dedupedMemory,
  );

  expect(memoryApi.updateMemoryFact).toHaveBeenCalledWith(
    "fact_profile_primary",
    {
      content: buildPersonalInfoMemoryContent(personalInfo),
      category: TEACHER_PROFILE_MEMORY_CATEGORY,
      confidence: 1,
    },
  );
  expect(memoryApi.deleteMemoryFact).toHaveBeenCalledWith(
    "fact_profile_duplicate",
  );
  expect(memoryApi.deleteMemoryFact).not.toHaveBeenCalledWith("fact_keep");
});
