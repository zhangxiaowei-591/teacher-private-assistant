import type { Message } from "@langchain/langgraph-sdk";
import { expect, test, vi } from "vitest";

import {
  getAssistantTurnUsageMessages,
  getMessageGroups,
} from "@/core/messages/utils";

test("aggregates token usage messages once per assistant turn", () => {
  const messages = [
    {
      id: "human-1",
      type: "human",
      content: "Plan a trip",
    },
    {
      id: "ai-1",
      type: "ai",
      content: "",
      tool_calls: [{ id: "tool-1", name: "web_search", args: {} }],
      usage_metadata: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
    },
    {
      id: "tool-1-result",
      type: "tool",
      name: "web_search",
      tool_call_id: "tool-1",
      content: "[]",
    },
    {
      id: "ai-2",
      type: "ai",
      content: "Here is the itinerary",
      usage_metadata: { input_tokens: 2, output_tokens: 8, total_tokens: 10 },
    },
    {
      id: "human-2",
      type: "human",
      content: "Make it shorter",
    },
    {
      id: "ai-3",
      type: "ai",
      content: "Short version",
      usage_metadata: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
    },
  ] as Message[];

  const groups = getMessageGroups(messages);
  const usageMessagesByGroupIndex = getAssistantTurnUsageMessages(groups);

  expect(groups.map((group) => group.type)).toEqual([
    "human",
    "assistant:processing",
    "assistant",
    "human",
    "assistant",
  ]);

  expect(
    usageMessagesByGroupIndex.map(
      (groupMessages) => groupMessages?.map((message) => message.id) ?? null,
    ),
  ).toEqual([null, null, ["ai-1", "ai-2"], null, ["ai-3"]]);
});

test("hides internal todo reminder messages from message groups", () => {
  const messages = [
    {
      id: "human-1",
      type: "human",
      content: "Audit the middleware",
    },
    {
      id: "todo-reminder-1",
      type: "human",
      name: "todo_completion_reminder",
      content: "<system_reminder>finish todos</system_reminder>",
    },
    {
      id: "todo-reminder-2",
      type: "human",
      name: "todo_reminder",
      content: "<system_reminder>remember todos</system_reminder>",
    },
    {
      id: "ai-1",
      type: "ai",
      content: "Done",
    },
  ] as Message[];

  const groups = getMessageGroups(messages);

  expect(groups.map((group) => group.type)).toEqual(["human", "assistant"]);
  expect(
    groups.flatMap((group) => group.messages).map((message) => message.id),
  ).toEqual(["human-1", "ai-1"]);
});

test("hides teaching-design model prompts from message groups", () => {
  const messages = [
    {
      id: "human-hidden",
      type: "human",
      content: [
        {
          type: "text",
          text: "请基于以下已确认信息生成教学设计，直接给出可编辑成稿：\n- 学段学科：小学数学",
        },
      ],
    },
    {
      id: "ai-1",
      type: "ai",
      content: "# 表内乘法（一）教学设计",
    },
  ] as Message[];

  const groups = getMessageGroups(messages);

  expect(groups.map((group) => group.type)).toEqual(["assistant"]);
  expect(
    groups.flatMap((group) => group.messages).map((message) => message.id),
  ).toEqual(["ai-1"]);
});

test("hides story-video model prompts from message groups", () => {
  const messages = [
    {
      id: "human-visible",
      type: "human",
      content:
        "请帮我生成故事视频\n- 主题内容：《藤野先生》背景故事视频\n- 时长：60-90 秒\n- 面向对象：八年级学生",
    },
    {
      id: "human-hidden",
      type: "human",
      content: [
        {
          type: "text",
          text: "请基于以下已确认信息生成故事视频，优先交付可播放 mp4，并同步输出可编辑素材包：\n\n- 主题内容：《藤野先生》背景故事视频\n\n生成要求：\n- 本次任务默认目标是生成最终 mp4",
        },
      ],
    },
    {
      id: "ai-1",
      type: "ai",
      content: "故事视频进度",
    },
  ] as Message[];

  const groups = getMessageGroups(messages);

  expect(groups.map((group) => group.type)).toEqual(["human", "assistant"]);
  expect(
    groups.flatMap((group) => group.messages).map((message) => message.id),
  ).toEqual(["human-visible", "ai-1"]);
});

test("ignores orphan tool messages without raising console errors", () => {
  const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {
    // Keep the test output quiet; the assertion below verifies no render-path
    // console error is emitted for historical orphan tool messages.
  });
  const messages = [
    {
      id: "human-1",
      type: "human",
      content: "我要做一个视频",
    },
    {
      id: "ai-1",
      type: "ai",
      content: "需要确认视频的具体主题和内容。",
    },
    {
      id: "tool-orphan",
      type: "tool",
      name: "image_search",
      tool_call_id: "missing-tool-call",
      content: "{}",
    },
  ] as Message[];

  const groups = getMessageGroups(messages);

  expect(groups.map((group) => group.type)).toEqual(["human", "assistant"]);
  expect(consoleErrorSpy).not.toHaveBeenCalled();
  consoleErrorSpy.mockRestore();
});
