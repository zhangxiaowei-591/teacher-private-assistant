import { expect, test } from "vitest";

import {
  buildStoryVideoConfirmedVisibleContent,
  buildStoryVideoProgressTodos,
  buildStoryVideoPrompt,
  buildTeachingDesignConfirmedVisibleContent,
  buildTeachingDesignPrompt,
  buildTeachingDesignProgressTodos,
  replaceStoryVideoFormMessage,
  extractTeachingDesignDraftFromText,
  getScenarioBySuggestionLabel,
  getScenarioForMessage,
  replaceTeachingDesignFormMessage,
  shouldShowStoryVideoFormForMessage,
  shouldShowTeachingDesignFormForMessage,
  STORY_VIDEO_FORM_MARKER,
  stripTeachingDesignControlMarkers,
  TEACHING_DESIGN_FORM_MARKER,
} from "@/core/scenarios";

test("does not ask for teaching-design details again after form-confirmed prompt", () => {
  const confirmedPrompt = [
    "请生成一份可直接编辑使用的教学设计。",
    "以下信息已经由用户在表单中确认，请直接开始生成，不要再次要求填写或确认这些字段。",
    "",
    "已确认信息：",
    "- 学段学科：小学数学",
    "- 教材版本：人教版",
    "- 教材：数学 二年级上册",
    "- 章节：100以内的加法(二)",
    "- 课时：1 课时 / 45 分钟",
    "- 输出范围：教案、学案、作业设计",
    "- 教学目标侧重：方法迁移、阅读理解",
    "",
    "生成要求：",
    "- 只生成已选择的输出范围，不扩展未选择材料。",
    "- 面向一线课堂使用，结构清晰，活动、任务和评价可落地。",
  ].join("\n");

  expect(shouldShowTeachingDesignFormForMessage(confirmedPrompt)).toBe(false);
});

test("builds a concise confirmed teaching-design prompt", () => {
  const prompt = buildTeachingDesignPrompt({
    stageSubject: "小学数学",
    textbookVersion: "人教版",
    textbookId: "tb_demo",
    textbook: "数学 二年级上册",
    chapter: "角的初步认识",
    classHours: "1 课时 / 45 分钟",
    scopes: ["教案"],
    studentProfile: "",
    extraRequirements: "",
    objectiveFocus: [],
  });

  expect(prompt).toContain("请基于以下已确认信息生成教学设计");
  expect(prompt).toContain("- 学段学科：小学数学");
  expect(prompt).toContain("- 输出范围：教案");
  expect(prompt).not.toContain("teaching-design-confirmed");
  expect(prompt).not.toContain("个人信息只用于默认填充");
  expect(stripTeachingDesignControlMarkers(prompt)).not.toContain(
    "teaching-design-confirmed",
  );
  expect(stripTeachingDesignControlMarkers(prompt)).toContain(
    "- 学段学科：小学数学",
  );
  expect(prompt).not.toContain("待补充");
  expect(prompt).not.toContain("以下信息已经由用户在表单中确认");
  expect(prompt).not.toContain("不要再次要求填写或确认这些字段");
  expect(shouldShowTeachingDesignFormForMessage(prompt)).toBe(false);
});

test("recognizes confirmed geography teaching-design prompts", () => {
  const confirmedPrompt = [
    "请生成一份可直接编辑使用的教学设计。",
    "以下信息已经由用户在表单中确认，请直接开始生成，不要再次要求填写或确认这些字段。",
    "",
    "已确认信息：",
    "- 学段学科：高中地理",
    "- 教材版本：湘教版",
    "- 教材：地理 必修 第一册",
    "- 章节：大气的受热过程",
    "- 课时：1 课时 / 45 分钟",
    "- 输出范围：教案、学案",
  ].join("\n");

  expect(shouldShowTeachingDesignFormForMessage(confirmedPrompt)).toBe(false);
});

test("infers common K12 subject and version aliases from direct request", () => {
  const draft = extractTeachingDesignDraftFromText(
    "请按人教版（PEP）小学英语三年级上册 Unit 1 Hello 做 1 课时教案。",
  );

  expect(draft.stageSubject).toBe("小学英语");
  expect(draft.textbookVersion).toBe("人教版(PEP)");
  expect(draft.textbook).toContain("英语三年级上册");
  expect(draft.chapter).toContain("Unit 1 Hello");
  expect(draft.classHours).toBe("1 课时");
  expect(shouldShowTeachingDesignFormForMessage(draft.extraRequirements)).toBe(
    false,
  );
});

test("infers primary textbook names from grade and volume", () => {
  const draft = extractTeachingDesignDraftFromText(
    "请生成人教版小学数学二年级上册表内乘法（一）2 课时学案。",
  );

  expect(draft.stageSubject).toBe("小学数学");
  expect(draft.textbook).toContain("数学二年级上册");
  expect(draft.chapter).toContain("表内乘法");
  expect(draft.classHours).toBe("2 课时");
  expect(draft.scopes).toEqual(["学案"]);
});

test("does not treat bare teaching-design intent as extra requirements", () => {
  const draft = extractTeachingDesignDraftFromText("我要做教学设计");

  expect(draft.extraRequirements).toBe("");
});

test("routes teaching-design through scenario registry", () => {
  expect(getScenarioBySuggestionLabel("教学设计")?.id).toBe("teaching-design");
  expect(getScenarioForMessage("我要做教学设计")?.id).toBe("teaching-design");
  expect(getScenarioForMessage("请总结这篇文章")).toBeUndefined();
});

test("does not route teaching-design optimization into the new-design form", () => {
  expect(getScenarioForMessage("你可以继续优化这个教案吗")).toBeUndefined();
  expect(getScenarioForMessage("帮我完善刚才生成的教学设计")).toBeUndefined();
  expect(getScenarioForMessage("请把上面的学案再精简一点")).toBeUndefined();
});

test("does not inject local teaching-design messages for quick action confirmation", () => {
  const messages: { type: string; content: string }[] = [];
  const confirmedContent = buildTeachingDesignConfirmedVisibleContent(
    buildTeachingDesignPrompt({
      stageSubject: "小学数学",
      textbookVersion: "人教版",
      textbookId: "tb_demo",
      textbook: "数学 二年级上册",
      chapter: "角的初步认识",
      classHours: "1 课时 / 45 分钟",
      scopes: ["教案"],
      studentProfile: "",
      extraRequirements: "",
      objectiveFocus: [],
    }),
  );

  expect(replaceTeachingDesignFormMessage(messages, confirmedContent)).toBe(
    messages,
  );
});

test("builds a user-facing confirmation message without model-only instructions", () => {
  const confirmedContent = buildTeachingDesignConfirmedVisibleContent(
    buildTeachingDesignPrompt({
      stageSubject: "小学数学",
      textbookVersion: "人教版",
      textbookId: "tb_demo",
      textbook: "数学 二年级上册",
      chapter: "表内乘法(一)",
      classHours: "1 课时 / 45 分钟",
      scopes: ["教案"],
      studentProfile: "",
      extraRequirements: "",
      objectiveFocus: [],
    }),
  );

  expect(confirmedContent).toContain("请帮我进行教学设计");
  expect(confirmedContent).toContain("- 学段学科：小学数学");
  expect(confirmedContent).toContain("- 输出范围：教案");
  expect(confirmedContent).not.toContain("教学设计信息已确认");
  expect(confirmedContent).not.toContain("已确认信息：");
  expect(confirmedContent).not.toContain("任务已开始");
  expect(confirmedContent).not.toContain("请基于以下已确认信息生成教学设计");
  expect(confirmedContent).not.toContain("生成要求");
  expect(confirmedContent).not.toContain("未填写的可选信息");
});

test("replaces only the in-chat teaching-design form message", () => {
  const messages = [
    { type: "human", content: "我要做教学设计" },
    {
      type: "ai",
      content: `我需要先确认教学设计的关键信息\n\n${TEACHING_DESIGN_FORM_MARKER}`,
      additional_kwargs: { teaching_design_initial_request: "我要做教学设计" },
    },
  ];
  const confirmedContent = "请帮我进行教学设计";
  const nextMessages = replaceTeachingDesignFormMessage(
    messages,
    confirmedContent,
  );

  expect(nextMessages).toHaveLength(2);
  expect(nextMessages[0]).toBe(messages[0]);
  expect(nextMessages[1]?.type).toBe("human");
  expect(nextMessages[1]?.content).toBe(confirmedContent);
  expect(nextMessages[1]?.additional_kwargs).toEqual({});
});

test("removes bare teaching-design scenario label after form confirmation", () => {
  const messages = [
    { type: "human", content: " 教学设计\n" },
    {
      type: "ai",
      content: `我需要先确认教学设计的关键信息\n\n${TEACHING_DESIGN_FORM_MARKER}`,
      additional_kwargs: { teaching_design_initial_request: "教学设计" },
    },
  ];
  const confirmedContent = "请帮我进行教学设计";
  const nextMessages = replaceTeachingDesignFormMessage(
    messages,
    confirmedContent,
  );

  expect(nextMessages).toHaveLength(1);
  expect(nextMessages[0]?.type).toBe("human");
  expect(nextMessages[0]?.content).toBe(confirmedContent);
});

test("builds visible teaching-design progress steps", () => {
  expect(buildTeachingDesignProgressTodos("running")).toEqual([
    { content: "确认教学设计信息", status: "completed" },
    { content: "加载教学设计技能进行任务", status: "in_progress" },
    { content: "任务生成及完善", status: "pending" },
  ]);
  expect(
    buildTeachingDesignProgressTodos("completed").map((todo) => todo.status),
  ).toEqual(["completed", "completed", "completed"]);
});

test("routes story-video through scenario registry", () => {
  expect(getScenarioBySuggestionLabel("故事视频")?.id).toBe("story-video");
  expect(getScenarioForMessage("我要做故事视频")?.id).toBe("story-video");
  expect(
    getScenarioForMessage("请帮小学二年级学生生成认识时间故事视频")?.id,
  ).toBe("story-video");
  expect(
    getScenarioForMessage("请给小学二年级学生生成 60 秒认识时间故事视频"),
  ).toBeUndefined();
});

test("builds story-video prompt with only core required fields", () => {
  const prompt = buildStoryVideoPrompt({
    topic: "认识时间的课堂导入故事",
    duration: "60-90 秒",
    audience: "小学二年级学生",
    extraRequirements: "",
  });

  expect(prompt).toContain("- 主题内容：认识时间的课堂导入故事");
  expect(prompt).toContain("- 时长：60-90 秒");
  expect(prompt).toContain("- 面向对象：小学二年级学生");
  expect(prompt).toContain("其余字段由 AI");
  expect(prompt).toContain("当前任务的最高优先级");
  expect(prompt).toContain("不要在任务中途或任务完成后追问用户是否真实需要");
  expect(prompt).toContain("不要追问用途、输出格式、视觉风格");
  expect(prompt).toContain("按我的要求输出");
  expect(prompt).toContain("默认目标是生成最终 mp4");
  expect(prompt).toContain("不要询问用户当前环境是否有图像、视频、TTS 或脚本执行工具");
  expect(prompt).toContain("故事视频素材包/manifest");
  expect(prompt).toContain("关键参考图规划");
  expect(prompt).toContain("图像生成技能或工具可用");
  expect(prompt).toContain("视频生成技能或工具可用");
  expect(prompt).toContain("合成为 mp4");
  expect(prompt).toContain("不要循环等待");
  expect(prompt).not.toContain("学段学科：");
  expect(prompt).not.toContain("视频类型：");
  expect(prompt).not.toContain("目标用途：");
  expect(shouldShowStoryVideoFormForMessage(prompt)).toBe(false);
});

test("builds user-facing story-video confirmation without model instructions", () => {
  const confirmedContent = buildStoryVideoConfirmedVisibleContent(
    buildStoryVideoPrompt({
      topic: "《背影》作者背景故事",
      duration: "2 分钟左右",
      audience: "初中八年级学生",
      extraRequirements: "课堂导入使用",
    }),
  );

  expect(confirmedContent).toContain("请帮我生成故事视频");
  expect(confirmedContent).toContain("- 主题内容：《背影》作者背景故事");
  expect(confirmedContent).toContain("- 时长：2 分钟左右");
  expect(confirmedContent).toContain("- 面向对象：初中八年级学生");
  expect(confirmedContent).toContain("- 补充要求：课堂导入使用");
  expect(confirmedContent).not.toContain("请基于以下已确认信息生成故事视频");
  expect(confirmedContent).not.toContain("生成要求");
  expect(confirmedContent).not.toContain("其余字段由 AI");
});

test("removes bare story-video scenario label after form confirmation", () => {
  const messages = [
    { type: "human", content: " 故事视频\n" },
    {
      type: "ai",
      content: `我需要先确认故事视频的核心信息\n\n${STORY_VIDEO_FORM_MARKER}`,
      additional_kwargs: { story_video_initial_request: "故事视频" },
    },
  ];
  const confirmedContent = "请帮我生成故事视频";
  const nextMessages = replaceStoryVideoFormMessage(messages, confirmedContent);

  expect(nextMessages).toHaveLength(1);
  expect(nextMessages[0]?.type).toBe("human");
  expect(nextMessages[0]?.content).toBe(confirmedContent);
});

test("builds visible story-video progress steps", () => {
  expect(buildStoryVideoProgressTodos("running")).toEqual([
    { content: "确认故事视频信息", status: "completed" },
    { content: "规划故事结构与分镜", status: "in_progress" },
    { content: "准备镜头素材和提示词", status: "pending" },
    { content: "准备字幕和合成清单", status: "pending" },
    { content: "输出视频文件或素材包", status: "pending" },
  ]);
  expect(
    buildStoryVideoProgressTodos("completed").map((todo) => todo.status),
  ).toEqual([
    "completed",
    "completed",
    "completed",
    "completed",
    "completed",
  ]);
});
