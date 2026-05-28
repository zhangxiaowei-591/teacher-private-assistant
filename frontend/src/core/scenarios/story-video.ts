export const STORY_VIDEO_FORM_MARKER = "<!-- story-video-form -->";

const STORY_VIDEO_CONFIRMED_COMMENT_PATTERN =
  /<!--\s*story-video-confirmed:[\s\S]*?-->/g;

export type StoryVideoDraft = {
  topic: string;
  duration: string;
  audience: string;
  extraRequirements: string;
};

export type StoryVideoLocalMessage = {
  type?: string;
  content?: unknown;
  additional_kwargs?: Record<string, unknown>;
};

export type StoryVideoProgressStatus = "running" | "completed";

export const STORY_VIDEO_DEFAULT_DRAFT: StoryVideoDraft = {
  topic: "",
  duration: "60-90 秒",
  audience: "",
  extraRequirements: "",
};

export const STORY_VIDEO_DURATION_OPTIONS = [
  "30 秒以内",
  "60-90 秒",
  "2 分钟左右",
  "3-5 分钟",
];

function hasExplicitDuration(text: string): boolean {
  return (
    /\d+\s*-\s*\d+\s*(秒|分钟)/.test(text) ||
    /\d+\s*(秒|分钟)/.test(text) ||
    STORY_VIDEO_DURATION_OPTIONS.some((duration) => text.includes(duration))
  );
}

function extractConfirmedField(text: string, label: string): string {
  const match = new RegExp(
    `(?:^|\\n)\\s*(?:[-•]\\s*)?${label}\\s*[：:]\\s*([^\\n]+)`,
    "u",
  ).exec(text);
  return match?.[1]?.trim() ?? "";
}

function isBareStoryVideoIntent(text: string): boolean {
  const normalized = text.replace(/[，。,.！!？?\s]/g, "");
  return /^(我想|我要|帮我|请帮我|请)?(做|生成|设计|写|出)?(一份|一个)?(故事视频|绘本视频|课文视频|背景故事视频|视频素材包|视频脚本|分镜脚本)$/.test(
    normalized,
  );
}

export function extractStoryVideoDraftFromText(text: string): StoryVideoDraft {
  const normalized = text.trim();
  if (!normalized) {
    return STORY_VIDEO_DEFAULT_DRAFT;
  }
  const duration =
    /\d+\s*-\s*\d+\s*秒/.exec(normalized)?.[0]?.replace(/\s+/g, "") ??
    /\d+\s*秒/.exec(normalized)?.[0]?.replace(/\s+/g, " ") ??
    /\d+\s*分钟/.exec(normalized)?.[0]?.replace(/\s+/g, " ") ??
    "";
  const audience =
    /(小学|初中|高中)[一二三四五六七八九0-9]?年级?(学生)?/.exec(
      normalized,
    )?.[0] ??
    /面向[^，,。；;]{2,16}/.exec(normalized)?.[0]?.replace(/^面向/, "") ??
    "";

  return {
    ...STORY_VIDEO_DEFAULT_DRAFT,
    topic: isBareStoryVideoIntent(normalized) ? "" : normalized,
    duration: duration || STORY_VIDEO_DEFAULT_DRAFT.duration,
    audience,
    extraRequirements: "",
  };
}

export function stripStoryVideoControlMarkers(content: string): string {
  return content
    .replaceAll(STORY_VIDEO_FORM_MARKER, "")
    .replace(STORY_VIDEO_CONFIRMED_COMMENT_PATTERN, "")
    .trim();
}

export function containsStoryVideoFormMarker(content: string): boolean {
  return content.includes(STORY_VIDEO_FORM_MARKER);
}

export function buildStoryVideoPrompt(draft: StoryVideoDraft): string {
  const lines = [
    "请基于以下已确认信息生成故事视频，优先交付可播放 mp4，并同步输出可编辑素材包：",
    "",
    "- 主题内容：" + draft.topic.trim(),
    "- 时长：" + draft.duration.trim(),
    "- 面向对象：" + draft.audience.trim(),
  ];
  if (draft.extraRequirements.trim()) {
    lines.push("- 补充要求：" + draft.extraRequirements.trim());
  }
  lines.push(
    "",
    "生成要求：",
    "- 其余字段由 AI 根据主题内容、时长和面向对象自动判断，不要再次要求用户填写。",
    "- 本次已确认的主题内容、时长和面向对象是当前任务的最高优先级。个人信息、任课信息和历史记忆只能作为默认补全或风格参考，不能限制用户生成其它年级、学科或主题的故事视频素材。",
    "- 如果记忆或个人资料与当前确认字段不一致，静默忽略冲突的记忆/资料，直接按当前确认字段生成；不要在任务中途或任务完成后追问用户是否真实需要。",
    "- 主题内容、时长和面向对象齐全时，不要追问用途、输出格式、视觉风格、配音字幕、是否更换任教学科或是否为他人准备，直接按合理默认值生成。",
    "- 如果用户已经拒绝过多余追问或明确表示“按我的要求输出”，立刻继续执行当前任务，不要再次确认。",
    "- 不要询问用户当前环境是否有图像、视频、TTS 或脚本执行工具；工具能力是系统内部执行条件，应由你自行检查或尝试调用。",
    "- 不要输出“当前环境是否配置视频生成服务/API 密钥”这类确认问题；密钥和工具状态只能通过实际工具调用结果判断。",
    "- 不要凭空判断“未检测到可用的视频生成工具或 API 密钥”；必须先尝试调用底层视频生成脚本，只有脚本真实失败、超时或返回缺少密钥时才降级说明。",
    "- 本次任务默认目标是生成最终 mp4；如当前视频、图像、TTS 或合成工具未配置，自动降级交付素材包、分镜、字幕和 manifest，简短说明缺少的内部环节，不要循环等待，也不要伪造视频链接。",
    "- 只有真实 mp4 文件已经生成并展示时，才可以说明“视频已生成”；如果没有 mp4，只能说明“已完成故事视频素材包/manifest，可在配置视频模型后继续生成成片”。",
    "- 输出完整故事视频素材包，包含视频定位、故事梗概、角色设定、分镜脚本、关键参考图规划、图片/视频提示词、旁白字幕、课堂配套问题、合成 manifest 和生成建议。",
    "- 在素材包中加入“关键参考图规划”，默认规划 1-3 张参考图：角色参考图、核心场景图、镜头首帧图；每张图给出用途、画面说明、英文图片提示词、建议画幅和建议文件名。",
    "- 如果图像生成技能或工具可用，可在素材包完成后生成这些参考图并作为文件展示；如果不可用，只输出参考图提示词，不阻塞任务。",
    "- 如果视频生成技能或工具可用，为每个镜头生成短视频片段；如果不可用但图像可用，使用镜头首帧图合成图片绘本式 mp4。",
    "- 如果脚本执行能力可用，使用 story-video-generation 的合成脚本把镜头素材、字幕和可选背景音乐合成为 mp4；最终文件顺序为 mp4、Markdown 素材包、字幕、参考图。脚本不可用时不要向用户确认工具能力，直接交付可生成的素材包和 manifest。",
  );
  return lines.join("\n");
}

export function buildStoryVideoConfirmedVisibleContent(prompt: string): string {
  const confirmed = stripStoryVideoControlMarkers(prompt);
  const lines = ["请帮我生成故事视频"];
  const topic = extractConfirmedField(confirmed, "主题内容");
  const duration = extractConfirmedField(confirmed, "时长");
  const audience = extractConfirmedField(confirmed, "面向对象");
  const extraRequirements = extractConfirmedField(confirmed, "补充要求");
  if (topic) lines.push(`- 主题内容：${topic}`);
  if (duration) lines.push(`- 时长：${duration}`);
  if (audience) lines.push(`- 面向对象：${audience}`);
  if (extraRequirements) lines.push(`- 补充要求：${extraRequirements}`);
  return lines.join("\n");
}

export function replaceStoryVideoFormMessage<T extends StoryVideoLocalMessage>(
  messages: T[],
  confirmedContent: string,
): T[] {
  const assistantFormMessageIndex = messages.findIndex(
    (message) =>
      message.type === "ai" &&
      typeof message.content === "string" &&
      containsStoryVideoFormMarker(message.content),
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
    previousContent.trim() === "故事视频";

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

export function buildStoryVideoProgressTodos(
  status: StoryVideoProgressStatus = "running",
) {
  const completed = status === "completed";
  return [
    {
      content: "确认故事视频信息",
      status: "completed" as const,
    },
    {
      content: "规划故事结构与分镜",
      status: completed ? ("completed" as const) : ("in_progress" as const),
    },
    {
      content: "准备镜头素材和提示词",
      status: completed ? ("completed" as const) : ("pending" as const),
    },
    {
      content: "准备字幕和合成清单",
      status: completed ? ("completed" as const) : ("pending" as const),
    },
    {
      content: "输出视频文件或素材包",
      status: completed ? ("completed" as const) : ("pending" as const),
    },
  ];
}

export function shouldShowStoryVideoFormForMessage(text: string): boolean {
  const normalized = stripStoryVideoControlMarkers(text).trim();
  if (!normalized) {
    return false;
  }
  if (
    normalized.startsWith("请基于以下已确认信息生成故事视频素材包") ||
    normalized.startsWith("请基于以下已确认信息生成故事视频")
  ) {
    return false;
  }
  if (!/故事视频|绘本视频|课文视频|背景故事视频|视频素材包|视频脚本|分镜脚本/.test(normalized)) {
    return false;
  }
  const draft = extractStoryVideoDraftFromText(normalized);
  return !draft.topic || !hasExplicitDuration(normalized) || !draft.audience;
}
