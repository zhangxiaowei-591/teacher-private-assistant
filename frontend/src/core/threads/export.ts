import type { Message } from "@langchain/langgraph-sdk";

import {
  extractContentFromMessage,
  extractReasoningContentFromMessage,
  hasContent,
  hasToolCalls,
  isHiddenFromUIMessage,
  stripUploadedFilesTag,
} from "../messages/utils";
import { stripTeachingDesignControlMarkers } from "../scenarios";

import type { AgentThread } from "./types";
import { titleOfThread } from "./utils";

function formatMessageContent(message: Message): string {
  const text = extractContentFromMessage(message);
  if (!text) return "";
  return stripTeachingDesignControlMarkers(stripUploadedFilesTag(text)).trim();
}

function formatToolCalls(message: Message): string {
  if (message.type !== "ai" || !hasToolCalls(message)) return "";
  const calls = message.tool_calls ?? [];
  return calls.map((call) => `- **Tool:** \`${call.name}\``).join("\n");
}

export function formatThreadAsMarkdown(
  thread: AgentThread,
  messages: Message[],
): string {
  const title = titleOfThread(thread);
  const createdAt = thread.created_at
    ? new Date(thread.created_at).toLocaleString()
    : "Unknown";

  const lines: string[] = [
    `# ${title}`,
    "",
    `*Exported on ${new Date().toLocaleString()} · Created ${createdAt}*`,
    "",
    "---",
    "",
  ];

  for (const message of messages.filter(
    (message) => !isHiddenFromUIMessage(message),
  )) {
    if (message.type === "human") {
      const content = formatMessageContent(message);
      if (content) {
        lines.push(`## 🧑 User`, "", content, "", "---", "");
      }
    } else if (message.type === "ai") {
      const reasoning = extractReasoningContentFromMessage(message);
      const content = formatMessageContent(message);
      const toolCalls = formatToolCalls(message);

      if (!content && !toolCalls && !reasoning) continue;

      lines.push(`## 🤖 Assistant`);

      if (reasoning) {
        lines.push(
          "",
          "<details>",
          "<summary>Thinking</summary>",
          "",
          reasoning,
          "",
          "</details>",
        );
      }

      if (toolCalls) {
        lines.push("", toolCalls);
      }

      if (content && hasContent(message)) {
        lines.push("", content);
      }

      lines.push("", "---", "");
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}

export function formatThreadAsJSON(
  thread: AgentThread,
  messages: Message[],
): string {
  const exportData = {
    title: titleOfThread(thread),
    thread_id: thread.thread_id,
    created_at: thread.created_at,
    exported_at: new Date().toISOString(),
    messages: messages.map((msg) => ({
      type: msg.type,
      id: msg.id,
      content: typeof msg.content === "string" ? msg.content : msg.content,
      ...(msg.type === "ai" && msg.tool_calls?.length
        ? { tool_calls: msg.tool_calls }
        : {}),
    })),
  };
  return JSON.stringify(exportData, null, 2);
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^\p{L}\p{N}_\- ]/gu, "").trim() || "conversation";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineMarkdownToHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function splitMarkdownTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isMarkdownTableDivider(line: string): boolean {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function markdownTableToHtml(lines: string[]): string {
  const [headerLine, , ...bodyLines] = lines;
  const headers = headerLine ? splitMarkdownTableRow(headerLine) : [];
  const bodyRows = bodyLines.map(splitMarkdownTableRow);

  return [
    "<table>",
    "<thead><tr>",
    ...headers.map((cell) => `<th>${inlineMarkdownToHtml(cell)}</th>`),
    "</tr></thead>",
    "<tbody>",
    ...bodyRows.flatMap((row) => [
      "<tr>",
      ...row.map((cell) => `<td>${inlineMarkdownToHtml(cell)}</td>`),
      "</tr>",
    ]),
    "</tbody>",
    "</table>",
  ].join("");
}

export function markdownToWordHtml(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const html: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      continue;
    }

    if (
      trimmed.includes("|") &&
      lines[i + 1] &&
      isMarkdownTableDivider(lines[i + 1] ?? "")
    ) {
      const tableLines = [line, lines[i + 1] ?? ""];
      i += 2;
      while (i < lines.length && (lines[i] ?? "").includes("|")) {
        tableLines.push(lines[i] ?? "");
        i += 1;
      }
      i -= 1;
      html.push(markdownTableToHtml(tableLines));
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const level = Math.min(heading[1]?.length ?? 1, 6);
      html.push(
        `<h${level}>${inlineMarkdownToHtml(heading[2] ?? "")}</h${level}>`,
      );
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      html.push("<hr />");
      continue;
    }

    const unorderedItem = /^[-*]\s+(.+)$/.exec(trimmed);
    if (unorderedItem) {
      html.push(
        `<ul><li>${inlineMarkdownToHtml(unorderedItem[1] ?? "")}</li></ul>`,
      );
      continue;
    }

    const orderedItem = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (orderedItem) {
      html.push(
        `<ol><li>${inlineMarkdownToHtml(orderedItem[1] ?? "")}</li></ol>`,
      );
      continue;
    }

    const quote = /^>\s+(.+)$/.exec(trimmed);
    if (quote) {
      html.push(
        `<blockquote>${inlineMarkdownToHtml(quote[1] ?? "")}</blockquote>`,
      );
      continue;
    }

    html.push(`<p>${inlineMarkdownToHtml(trimmed)}</p>`);
  }

  return html.join("\n");
}

export function formatMarkdownAsWordDocumentHtml(markdown: string): string {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>教学文档</title>
  <style>
    body { font-family: "Microsoft YaHei", "PingFang SC", Arial, sans-serif; line-height: 1.7; color: #111827; }
    h1 { font-size: 24pt; margin: 24px 0 12px; }
    h2 { font-size: 18pt; margin: 20px 0 10px; }
    h3 { font-size: 14pt; margin: 16px 0 8px; }
    p, li, td, th { font-size: 11pt; }
    table { border-collapse: collapse; width: 100%; margin: 12px 0; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; vertical-align: top; }
    th { background: #f3f4f6; font-weight: 700; }
    blockquote { border-left: 4px solid #d1d5db; margin-left: 0; padding-left: 12px; color: #4b5563; }
    code { font-family: Consolas, monospace; background: #f3f4f6; padding: 1px 3px; }
  </style>
</head>
<body>
${markdownToWordHtml(markdown)}
</body>
</html>`;
}

function xmlText(text: string): string {
  return escapeHtml(text);
}

function wordRun(
  text: string,
  options?: { bold?: boolean; code?: boolean },
): string {
  const properties: string[] = [];
  if (options?.bold) {
    properties.push("<w:b/>");
  }
  if (options?.code) {
    properties.push(
      '<w:rStyle w:val="CodeChar"/><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/>',
    );
  }
  const propertiesXml =
    properties.length > 0 ? `<w:rPr>${properties.join("")}</w:rPr>` : "";
  return `<w:r>${propertiesXml}<w:t xml:space="preserve">${xmlText(text)}</w:t></w:r>`;
}

function markdownInlineToWordRuns(text: string): string {
  const runs: string[] = [];
  const pattern = /(\*\*([^*]+)\*\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      runs.push(wordRun(text.slice(lastIndex, match.index)));
    }
    if (match[2]) {
      runs.push(wordRun(match[2], { bold: true }));
    } else if (match[3]) {
      runs.push(wordRun(match[3], { code: true }));
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    runs.push(wordRun(text.slice(lastIndex)));
  }

  return runs.join("") || wordRun("");
}

function wordParagraph(
  text: string,
  style?: string,
  options?: {
    align?: "center";
    indent?: number;
    hanging?: number;
    before?: number;
    after?: number;
  },
): string {
  const properties: string[] = [];
  if (style) {
    properties.push(`<w:pStyle w:val="${style}"/>`);
  }
  if (options?.align) {
    properties.push(`<w:jc w:val="${options.align}"/>`);
  }
  if (options?.indent !== undefined || options?.hanging !== undefined) {
    properties.push(
      `<w:ind${options.indent !== undefined ? ` w:left="${options.indent}"` : ""}${
        options.hanging !== undefined ? ` w:hanging="${options.hanging}"` : ""
      }/>`,
    );
  }
  if (options?.before !== undefined || options?.after !== undefined) {
    properties.push(
      `<w:spacing${options.before !== undefined ? ` w:before="${options.before}"` : ""}${
        options.after !== undefined ? ` w:after="${options.after}"` : ""
      }/>`,
    );
  }
  const propertiesXml =
    properties.length > 0 ? `<w:pPr>${properties.join("")}</w:pPr>` : "";
  return `<w:p>${propertiesXml}${markdownInlineToWordRuns(text)}</w:p>`;
}

function wordTable(lines: string[]): string {
  const rows = lines
    .filter((line, index) => index !== 1)
    .map((line) => {
      const cells = splitMarkdownTableRow(line);
      const isHeader = line === lines[0];
      return `<w:tr>${cells
        .map(
          (cell) =>
            `<w:tc><w:tcPr><w:tcW w:w="2400" w:type="dxa"/><w:tcMar><w:top w:w="120" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar>${
              isHeader
                ? '<w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/>'
                : ""
            }</w:tcPr>${wordParagraph(cell, isHeader ? "TableHeader" : "TableText")}</w:tc>`,
        )
        .join("")}</w:tr>`;
    });
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblCellMar><w:top w:w="120" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar><w:tblBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="D1D5DB"/><w:left w:val="single" w:sz="6" w:space="0" w:color="D1D5DB"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="D1D5DB"/><w:right w:val="single" w:sz="6" w:space="0" w:color="D1D5DB"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="D1D5DB"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="D1D5DB"/></w:tblBorders></w:tblPr>${rows.join(
    "",
  )}</w:tbl>`;
}

function markdownToWordDocumentBody(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const xml: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      continue;
    }

    if (
      trimmed.includes("|") &&
      lines[i + 1] &&
      isMarkdownTableDivider(lines[i + 1] ?? "")
    ) {
      const tableLines = [line, lines[i + 1] ?? ""];
      i += 2;
      while (i < lines.length && (lines[i] ?? "").includes("|")) {
        tableLines.push(lines[i] ?? "");
        i += 1;
      }
      i -= 1;
      xml.push(wordTable(tableLines));
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const level = Math.min(heading[1]?.length ?? 1, 6);
      xml.push(
        wordParagraph(
          heading[2] ?? "",
          `Heading${Math.min(level, 3)}`,
          level === 1 ? { align: "center" } : undefined,
        ),
      );
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      continue;
    }

    const unorderedItem = /^[-*]\s+(.+)$/.exec(trimmed);
    if (unorderedItem) {
      xml.push(
        wordParagraph(`• ${unorderedItem[1] ?? ""}`, "ListParagraph", {
          indent: 720,
          hanging: 360,
        }),
      );
      continue;
    }

    const orderedItem = /^(\d+)\.\s+(.+)$/.exec(trimmed);
    if (orderedItem) {
      xml.push(
        wordParagraph(
          `${orderedItem[1]}. ${orderedItem[2] ?? ""}`,
          "ListParagraph",
          { indent: 720, hanging: 360 },
        ),
      );
      continue;
    }

    const quote = /^>\s+(.+)$/.exec(trimmed);
    if (quote) {
      xml.push(wordParagraph(quote[1] ?? "", "Quote"));
      continue;
    }

    xml.push(wordParagraph(trimmed));
  }

  return xml.join("");
}

function makeDocxDocumentXml(markdown: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
${markdownToWordDocumentBody(markdown)}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>
</w:body>
</w:document>`;
}

const DOCX_CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

const DOCX_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DOCX_DOCUMENT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const DOCX_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Microsoft YaHei" w:hAnsi="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="24"/><w:color w:val="111827"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:rPr><w:rFonts w:ascii="Microsoft YaHei" w:hAnsi="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="260"/></w:pPr><w:rPr><w:b/><w:rFonts w:ascii="Microsoft YaHei" w:hAnsi="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="420" w:after="220"/></w:pPr><w:rPr><w:b/><w:rFonts w:ascii="Microsoft YaHei" w:hAnsi="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="260" w:after="160"/></w:pPr><w:rPr><w:b/><w:rFonts w:ascii="Microsoft YaHei" w:hAnsi="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="80" w:line="360" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="120" w:after="120"/><w:ind w:left="360"/></w:pPr><w:rPr><w:i/><w:color w:val="4B5563"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="300" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="22"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TableHeader"><w:name w:val="Table Header"/><w:basedOn w:val="TableText"/><w:rPr><w:b/><w:sz w:val="22"/></w:rPr></w:style>
<w:style w:type="character" w:styleId="CodeChar"><w:name w:val="Code Char"/><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="22"/></w:rPr></w:style>
</w:styles>`;

const CRC_TABLE = new Uint32Array(
  Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return c >>> 0;
  }),
);

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16(buffer: number[], value: number) {
  buffer.push(value & 0xff, (value >>> 8) & 0xff);
}

function writeUint32(buffer: number[], value: number) {
  buffer.push(
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 24) & 0xff,
  );
}

function dosDateTime(date = new Date()) {
  const time =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    (date.getSeconds() >> 1);
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = Math.max(date.getFullYear() - 1980, 0);
  return { date: (year << 9) | (month << 5) | day, time };
}

function makeZip(
  entries: Array<{ path: string; content: string }>,
): Uint8Array {
  const encoder = new TextEncoder();
  const fileParts: number[] = [];
  const centralParts: number[] = [];
  const { date, time } = dosDateTime();

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const contentBytes = encoder.encode(entry.content);
    const crc = crc32(contentBytes);
    const localHeaderOffset = fileParts.length;

    writeUint32(fileParts, 0x04034b50);
    writeUint16(fileParts, 20);
    writeUint16(fileParts, 0x0800);
    writeUint16(fileParts, 0);
    writeUint16(fileParts, time);
    writeUint16(fileParts, date);
    writeUint32(fileParts, crc);
    writeUint32(fileParts, contentBytes.length);
    writeUint32(fileParts, contentBytes.length);
    writeUint16(fileParts, nameBytes.length);
    writeUint16(fileParts, 0);
    fileParts.push(...nameBytes, ...contentBytes);

    writeUint32(centralParts, 0x02014b50);
    writeUint16(centralParts, 20);
    writeUint16(centralParts, 20);
    writeUint16(centralParts, 0x0800);
    writeUint16(centralParts, 0);
    writeUint16(centralParts, time);
    writeUint16(centralParts, date);
    writeUint32(centralParts, crc);
    writeUint32(centralParts, contentBytes.length);
    writeUint32(centralParts, contentBytes.length);
    writeUint16(centralParts, nameBytes.length);
    writeUint16(centralParts, 0);
    writeUint16(centralParts, 0);
    writeUint16(centralParts, 0);
    writeUint16(centralParts, 0);
    writeUint32(centralParts, 0);
    writeUint32(centralParts, localHeaderOffset);
    centralParts.push(...nameBytes);
  }

  const centralDirectoryOffset = fileParts.length;
  const centralDirectorySize = centralParts.length;
  const end: number[] = [];
  writeUint32(end, 0x06054b50);
  writeUint16(end, 0);
  writeUint16(end, 0);
  writeUint16(end, entries.length);
  writeUint16(end, entries.length);
  writeUint32(end, centralDirectorySize);
  writeUint32(end, centralDirectoryOffset);
  writeUint16(end, 0);

  return new Uint8Array([...fileParts, ...centralParts, ...end]);
}

export function formatMarkdownAsDocxBytes(markdown: string): Uint8Array {
  return makeZip([
    { path: "[Content_Types].xml", content: DOCX_CONTENT_TYPES },
    { path: "_rels/.rels", content: DOCX_RELS },
    { path: "word/_rels/document.xml.rels", content: DOCX_DOCUMENT_RELS },
    { path: "word/document.xml", content: makeDocxDocumentXml(markdown) },
    { path: "word/styles.xml", content: DOCX_STYLES },
  ]);
}

export function downloadAsFile(
  content: string,
  filename: string,
  mimeType: string,
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportMarkdownAsWordDocument(markdown: string, title: string) {
  const bytes = formatMarkdownAsDocxBytes(markdown);
  const arrayBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(arrayBuffer).set(bytes);
  const blob = new Blob([arrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const filename = `${sanitizeFilename(title)}.docx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportMarkdownAsMarkdownDocument(
  markdown: string,
  title: string,
) {
  const filename = `${sanitizeFilename(title)}.md`;
  downloadAsFile(markdown, filename, "text/markdown;charset=utf-8");
}

export function exportThreadAsMarkdown(
  thread: AgentThread,
  messages: Message[],
) {
  const markdown = formatThreadAsMarkdown(thread, messages);
  const filename = `${sanitizeFilename(titleOfThread(thread))}.md`;
  downloadAsFile(markdown, filename, "text/markdown;charset=utf-8");
}

export function exportThreadAsWordDocument(
  thread: AgentThread,
  messages: Message[],
) {
  const markdown = formatThreadAsMarkdown(thread, messages);
  exportMarkdownAsWordDocument(markdown, titleOfThread(thread));
}

export function exportThreadAsJSON(thread: AgentThread, messages: Message[]) {
  const json = formatThreadAsJSON(thread, messages);
  const filename = `${sanitizeFilename(titleOfThread(thread))}.json`;
  downloadAsFile(json, filename, "application/json;charset=utf-8");
}
