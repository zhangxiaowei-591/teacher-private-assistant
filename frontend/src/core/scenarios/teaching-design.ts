export const TEACHING_DESIGN_FORM_MARKER = "<!-- teaching-design-form -->";

const TEACHING_DESIGN_CONFIRMED_COMMENT_PATTERN =
  /<!--\s*teaching-design-confirmed:[\s\S]*?-->/g;

export type TeachingDesignScope = "教案" | "学案" | "作业设计";

export type TeachingDesignDraft = {
  stageSubject: string;
  textbookVersion: string;
  textbookId: string;
  textbook: string;
  chapter: string;
  classHours: string;
  scopes: TeachingDesignScope[];
  studentProfile: string;
  extraRequirements: string;
  objectiveFocus: string[];
};

export type TeachingDesignLocalMessage = {
  type?: string;
  content?: unknown;
  additional_kwargs?: Record<string, unknown>;
};

export type TeachingDesignProgressStatus = "running" | "completed";

export const TEACHING_DESIGN_DEFAULT_DRAFT: TeachingDesignDraft = {
  stageSubject: "",
  textbookVersion: "",
  textbookId: "",
  textbook: "",
  chapter: "",
  classHours: "",
  scopes: ["教案", "学案", "作业设计"],
  studentProfile: "",
  extraRequirements: "",
  objectiveFocus: [],
};

export const TEACHING_DESIGN_CLASS_HOURS = [
  "1 课时 / 40 分钟",
  "1 课时 / 45 分钟",
  "2 课时",
  "单元整体设计",
];

export const TEACHING_DESIGN_OBJECTIVE_OPTIONS = [
  "概念理解",
  "方法迁移",
  "阅读理解",
  "写作表达",
  "实验探究",
  "问题解决",
  "应试巩固",
  "核心素养导向",
];

const TEXTBOOK_VERSION_PATTERN =
  /人教版\(PEP\)|人教版（PEP）|北师大版|统编版|外研版|译林版|沪科版|湘教版|青岛版|仁爱版|苏教版|人教版/;

const SUBJECT_PATTERN =
  /道德与法治|思想政治|语文|数学|英语|物理|化学|历史|地理|生物/;

const GRADE_TO_STAGE: Record<string, "小学" | "初中" | "高中"> = {
  "1": "小学",
  "2": "小学",
  "3": "小学",
  "4": "小学",
  "5": "小学",
  "6": "小学",
  "7": "初中",
  "8": "初中",
  "9": "初中",
  一: "小学",
  二: "小学",
  三: "小学",
  四: "小学",
  五: "小学",
  六: "小学",
  七: "初中",
  八: "初中",
  九: "初中",
  高一: "高中",
  高二: "高中",
  高三: "高中",
};

function normalizeTextbookVersion(text: string): string {
  const version = new RegExp(
    `(${TEXTBOOK_VERSION_PATTERN.source})[（(]?\\s*(\\d{4})?\\s*[）)]?`,
  ).exec(text);
  if (!version) {
    return "";
  }
  const normalizedVersion = (version[1] ?? "").replace("（PEP）", "(PEP)");
  return [normalizedVersion, version[2]].filter(Boolean).join(" ");
}

function extractConfirmedField(text: string, label: string): string {
  const match = new RegExp(
    `(?:^|\\n)\\s*(?:[-•]\\s*)?${label}\\s*[：:]\\s*([^\\n]+)`,
    "u",
  ).exec(text);
  return match?.[1]?.trim() ?? "";
}

function inferStageSubject(text: string): string {
  const subject = SUBJECT_PATTERN.exec(text)?.[0] ?? "";
  if (!subject) {
    return "";
  }

  const explicitStage = /小学|初中|高中/.exec(text)?.[0];
  if (explicitStage) {
    return `${explicitStage}${subject}`;
  }

  const grade =
    /([1-9])\s*年级/.exec(text)?.[1] ??
    /([一二三四五六七八九])年级/.exec(text)?.[1] ??
    /(高一|高二|高三)/.exec(text)?.[1] ??
    "";
  const stage = grade ? GRADE_TO_STAGE[grade] : "";
  return stage ? `${stage}${subject}` : "";
}

function inferTextbook(text: string, stageSubject: string): string {
  const subject = stageSubject.replace(/小学|初中|高中/g, "");
  const grade =
    /([一二三四五六七八九])年级/.exec(text)?.[1] ??
    /([1-9])\s*年级/.exec(text)?.[1] ??
    "";
  const gradeLabel =
    grade === "1"
      ? "一"
      : grade === "2"
        ? "二"
        : grade === "3"
          ? "三"
          : grade === "4"
            ? "四"
            : grade === "5"
              ? "五"
              : grade === "6"
                ? "六"
                : grade === "7"
                  ? "七"
                  : grade === "8"
                    ? "八"
                    : grade === "9"
                      ? "九"
                      : grade;
  const term =
    text.includes("下学期") || text.includes("下册")
      ? "下册"
      : text.includes("上学期") || text.includes("上册")
        ? "上册"
        : "";

  if (subject && gradeLabel && term) {
    return `${subject}${gradeLabel}年级${term}`;
  }
  if (subject && gradeLabel) {
    return `${subject}${gradeLabel}年级`;
  }

  return (
    new RegExp(
      `(${SUBJECT_PATTERN.source})[^，,。；;\\s]{0,12}(上册|下册|必修[^，,。；;\\s]*)`,
      "u",
    ).exec(text)?.[0] ?? ""
  );
}

function inferChapter(text: string): string {
  return (
    /Unit\s*\d+\s*[^，,。；;）)]*/i.exec(text)?.[0]?.trim() ??
    /《[^》]+》/.exec(text)?.[0] ??
    /[^，,。；;\s]{2,24}[（(][一二三四五六七八九0-9]+[）)]/.exec(text)?.[0] ??
    /第[^，,。；;]*?(课|章|节|单元)/.exec(text)?.[0] ??
    ""
  );
}

function inferClassHours(text: string): string {
  if (/单元教学设计|单元整体|各课时/.test(text)) {
    return "单元整体设计";
  }
  return (
    /\d+\s*课时/.exec(text)?.[0]?.replace(/\s+/g, " ") ??
    /\d+\s*分钟/.exec(text)?.[0]?.replace(/\s+/g, " ") ??
    ""
  );
}

function inferScopes(text: string): TeachingDesignScope[] {
  const scopes: TeachingDesignScope[] = [];
  if (/教案|教学设计|课时教学设计|单元教学设计/.test(text)) {
    scopes.push("教案");
  }
  if (text.includes("学案")) {
    scopes.push("学案");
  }
  if (/作业|分层作业|作业设计/.test(text)) {
    scopes.push("作业设计");
  }
  return scopes.length > 0 ? scopes : TEACHING_DESIGN_DEFAULT_DRAFT.scopes;
}

function inferObjectiveFocus(text: string): string[] {
  return TEACHING_DESIGN_OBJECTIVE_OPTIONS.filter((option) =>
    text.includes(option),
  );
}

function isBareTeachingDesignIntent(text: string): boolean {
  const normalized = text.replace(/[，。,.！!？?\s]/g, "");
  return /^(我想|我要|帮我|请帮我|请)?(做|生成|设计|写|出)?(一份|一个)?(教学设计|教案|学案|作业设计|备课方案|备课)$/.test(
    normalized,
  );
}

export function extractTeachingDesignDraftFromText(
  text: string,
): TeachingDesignDraft {
  const trimmed = text.trim();
  const confirmedStageSubject = extractConfirmedField(trimmed, "学段学科");
  const confirmedTextbookVersion = extractConfirmedField(trimmed, "教材版本");
  const confirmedTextbook = extractConfirmedField(trimmed, "教材");
  const confirmedChapter = extractConfirmedField(trimmed, "章节");
  const confirmedClassHours = extractConfirmedField(trimmed, "课时");
  const confirmedScopes = extractConfirmedField(trimmed, "输出范围");
  const confirmedStudentProfile = extractConfirmedField(trimmed, "学情基础");
  const confirmedExtraRequirements = extractConfirmedField(trimmed, "更多要求");
  const confirmedObjectiveFocus = extractConfirmedField(
    trimmed,
    "教学目标侧重",
  );
  const stageSubject = confirmedStageSubject || inferStageSubject(trimmed);
  return {
    stageSubject,
    textbookVersion:
      normalizeTextbookVersion(confirmedTextbookVersion) ||
      normalizeTextbookVersion(trimmed),
    textbookId: "",
    textbook: confirmedTextbook || inferTextbook(trimmed, stageSubject),
    chapter: confirmedChapter || inferChapter(trimmed),
    classHours: confirmedClassHours || inferClassHours(trimmed),
    scopes: confirmedScopes
      ? (confirmedScopes
          .split(/[、,，]/)
          .map((scope) => scope.trim())
          .filter(Boolean) as TeachingDesignScope[])
      : inferScopes(trimmed),
    studentProfile: confirmedStudentProfile,
    extraRequirements:
      confirmedExtraRequirements ||
      (isBareTeachingDesignIntent(trimmed) ? "" : trimmed),
    objectiveFocus: confirmedObjectiveFocus
      ? confirmedObjectiveFocus
          .split(/[、,，]/)
          .map((objective) => objective.trim())
          .filter(Boolean)
      : inferObjectiveFocus(trimmed),
  };
}

export function containsTeachingDesignFormMarker(content: string): boolean {
  return content.includes(TEACHING_DESIGN_FORM_MARKER);
}

export function stripTeachingDesignFormMarker(content: string): string {
  return stripTeachingDesignControlMarkers(content);
}

export function stripTeachingDesignControlMarkers(content: string): string {
  return content
    .replaceAll(TEACHING_DESIGN_FORM_MARKER, "")
    .replace(TEACHING_DESIGN_CONFIRMED_COMMENT_PATTERN, "")
    .trim();
}

export function buildTeachingDesignConfirmedVisibleContent(prompt: string): string {
  const confirmed = stripTeachingDesignControlMarkers(prompt);
  const draft: TeachingDesignDraft = {
    ...TEACHING_DESIGN_DEFAULT_DRAFT,
    stageSubject: extractConfirmedField(confirmed, "学段学科"),
    textbookVersion: extractConfirmedField(confirmed, "教材版本"),
    textbook: extractConfirmedField(confirmed, "教材"),
    chapter: extractConfirmedField(confirmed, "章节"),
    classHours: extractConfirmedField(confirmed, "课时"),
    scopes:
      extractConfirmedField(confirmed, "输出范围")
        .split(/[、,，]/)
        .map((scope) => scope.trim())
        .filter(Boolean) as TeachingDesignScope[],
    studentProfile: extractConfirmedField(confirmed, "学情基础"),
    extraRequirements: extractConfirmedField(confirmed, "更多要求"),
    objectiveFocus: extractConfirmedField(confirmed, "教学目标侧重")
      .split(/[、,，]/)
      .map((objective) => objective.trim())
      .filter(Boolean),
  };
  const lines = ["请帮我进行教学设计"];
  addLine(lines, "学段学科", draft.stageSubject);
  addLine(lines, "教材版本", draft.textbookVersion);
  addLine(lines, "教材", draft.textbook);
  addLine(lines, "章节", draft.chapter);
  addLine(lines, "课时", draft.classHours);
  addLine(lines, "输出范围", draft.scopes);
  addLine(lines, "学情基础", draft.studentProfile);
  addLine(lines, "更多要求", draft.extraRequirements);
  addLine(lines, "教学目标侧重", draft.objectiveFocus);
  return lines.join("\n");
}

export function replaceTeachingDesignFormMessage<T extends TeachingDesignLocalMessage>(
  messages: T[],
  confirmedContent: string,
): T[] {
  const assistantFormMessageIndex = messages.findIndex(
    (message) =>
      message.type === "ai" &&
      typeof message.content === "string" &&
      containsTeachingDesignFormMarker(message.content),
  );
  if (assistantFormMessageIndex < 0) {
    return messages;
  }

  const previousMessage = messages[assistantFormMessageIndex - 1];
  const previousContent =
    typeof previousMessage?.content === "string" ? previousMessage.content : "";
  const shouldRemoveBareScenarioLabel =
    assistantFormMessageIndex > 0 &&
    previousMessage?.type === "human" &&
    previousContent.trim() === "教学设计";

  return messages
    .map((message, index) =>
      index === assistantFormMessageIndex
      ? {
          ...message,
          type: "human",
          content: confirmedContent,
          additional_kwargs: {},
        }
        : message,
    )
    .filter((_, index) =>
      shouldRemoveBareScenarioLabel
        ? index !== assistantFormMessageIndex - 1
        : true,
    );
}

export function buildTeachingDesignProgressTodos(
  status: TeachingDesignProgressStatus = "running",
) {
  const completed = status === "completed";
  return [
    {
      content: "确认教学设计信息",
      status: "completed" as const,
    },
    {
      content: "加载教学设计技能进行任务",
      status: completed ? ("completed" as const) : ("in_progress" as const),
    },
    {
      content: "任务生成及完善",
      status: completed ? ("completed" as const) : ("pending" as const),
    },
  ];
}

export function isTeachingDesignIntent(text: string): boolean {
  return /教学设计|教案|学案|作业设计|备课|说课稿|课件设计/.test(text);
}

export function isTeachingDesignOptimizationIntent(text: string): boolean {
  return (
    /优化|完善|改进|修改|调整|润色|继续|重写|精简|扩展|补充|强化|升级|迭代/.test(
      text,
    ) && /教学设计|教案|学案|作业设计|备课|这份|这个|上面|刚才/.test(text)
  );
}

export function hasCompleteTeachingDesignInfo(text: string): boolean {
  const draft = extractTeachingDesignDraftFromText(text);
  const hasStageSubject = Boolean(draft.stageSubject);
  const hasTextbookVersion = Boolean(draft.textbookVersion);
  const hasTextbook = Boolean(draft.textbook);
  const hasChapter = Boolean(draft.chapter);
  const hasClassHours = Boolean(draft.classHours);
  const hasScope =
    /(教案|学案|作业设计|教学设计|单元教学设计|课时教学设计)/.test(text);

  return (
    hasStageSubject &&
    hasTextbookVersion &&
    hasTextbook &&
    hasChapter &&
    hasClassHours &&
    hasScope
  );
}

export function shouldShowTeachingDesignFormForMessage(text: string): boolean {
  const trimmed = text.trim();
  return (
    isTeachingDesignIntent(trimmed) &&
    !isTeachingDesignOptimizationIntent(trimmed) &&
    !hasCompleteTeachingDesignInfo(trimmed)
  );
}

function addLine(lines: string[], label: string, value: string | string[]) {
  const normalized = Array.isArray(value) ? value.join("、") : value.trim();
  if (normalized) {
    lines.push(`- ${label}：${normalized}`);
  }
}

export function buildTeachingDesignPrompt(draft: TeachingDesignDraft): string {
  const lines = ["请基于以下已确认信息生成教学设计，直接给出可编辑成稿："];
  addLine(lines, "学段学科", draft.stageSubject);
  addLine(lines, "教材版本", draft.textbookVersion);
  addLine(lines, "教材", draft.textbook);
  addLine(lines, "章节", draft.chapter);
  addLine(lines, "课时", draft.classHours);
  addLine(lines, "输出范围", draft.scopes);
  addLine(lines, "学情基础", draft.studentProfile);
  addLine(lines, "更多要求", draft.extraRequirements);
  addLine(lines, "教学目标侧重", draft.objectiveFocus);
  lines.push(
    "",
    "生成要求：只生成已选择的输出范围；未填写的可选信息直接忽略，也不要再次要求用户确认。",
  );
  return lines.join("\n");
}
