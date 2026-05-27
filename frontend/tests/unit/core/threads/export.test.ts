import type { Message } from "@langchain/langgraph-sdk";
import { expect, test } from "vitest";

import {
  formatMarkdownAsDocxBytes,
  formatMarkdownAsWordDocumentHtml,
  formatThreadAsMarkdown,
} from "@/core/threads/export";
import type { AgentThread } from "@/core/threads/types";

test("formatThreadAsMarkdown excludes hidden teaching-design prompts", () => {
  const thread = {
    thread_id: "thread-1",
    values: { title: "角的初步认识" },
  } as AgentThread;
  const messages = [
    {
      type: "human",
      id: "hidden",
      content: "请基于以下已确认信息生成教学设计：\n- 学段学科：小学数学",
      additional_kwargs: { hide_from_ui: true },
    },
    {
      type: "ai",
      id: "ai",
      content: "# 教案\n\n可编辑成稿",
    },
  ] as Message[];

  const markdown = formatThreadAsMarkdown(thread, messages);

  expect(markdown).toContain("# 教案");
  expect(markdown).not.toContain("请基于以下已确认信息生成教学设计");
});

test("formatMarkdownAsWordDocumentHtml converts headings and tables", () => {
  const html = formatMarkdownAsWordDocumentHtml(
    [
      "# 教学设计",
      "",
      "| 环节 | 活动 |",
      "| --- | --- |",
      "| 导入 | 情境提问 |",
    ].join("\n"),
  );

  expect(html).toContain("<h1>教学设计</h1>");
  expect(html).toContain("<table>");
  expect(html).toContain("<th>环节</th>");
  expect(html).toContain("<td>情境提问</td>");
});

test("formatMarkdownAsDocxBytes creates a styled OOXML zip document", () => {
  const bytes = formatMarkdownAsDocxBytes(
    [
      "# 《背影》第一课时教案",
      "",
      "**教材版本**：部编版八年级上册",
      "",
      "## 一、教学目标",
      "",
      "- 了解作者朱自清的生平及写作背景",
      "",
      "| 环节 | 活动 |",
      "| --- | --- |",
      "| 导入 | 情境提问 |",
    ].join("\n"),
  );
  const text = new TextDecoder().decode(bytes);

  expect(bytes[0]).toBe(0x50);
  expect(bytes[1]).toBe(0x4b);
  expect(text).toContain("[Content_Types].xml");
  expect(text).toContain("word/document.xml");
  expect(text).toContain("word/_rels/document.xml.rels");
  expect(text).toContain(
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles",
  );
  expect(text).toContain("《背影》第一课时教案");
  expect(text).toContain("情境提问");
  expect(text).toContain("Microsoft YaHei");
  expect(text).toContain('w:jc w:val="center"');
  expect(text).toContain("TableHeader");
});
