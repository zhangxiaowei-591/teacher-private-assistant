import {
  shouldShowStoryVideoFormForMessage,
  STORY_VIDEO_FORM_MARKER,
} from "./story-video";
import {
  shouldShowTeachingDesignFormForMessage,
  TEACHING_DESIGN_FORM_MARKER,
} from "./teaching-design";

export type ScenarioId = "teaching-design" | "story-video";

export type ScenarioEntry = {
  id: ScenarioId;
  label: string;
  skillName: string;
  formMarker: string;
  confirmationMessage: string;
  preview: string;
  suggestionLabels: string[];
  shouldCollectFields: (message: string) => boolean;
};

export const SCENARIO_ENTRIES: ScenarioEntry[] = [
  {
    id: "teaching-design",
    label: "教学设计",
    skillName: "teaching-design",
    formMarker: TEACHING_DESIGN_FORM_MARKER,
    confirmationMessage: "我需要先确认教学设计的关键信息，填完后我会继续生成。",
    preview: "先补齐教学设计信息，再生成可编辑材料。",
    suggestionLabels: ["教学设计", "Teaching design"],
    shouldCollectFields: shouldShowTeachingDesignFormForMessage,
  },
  {
    id: "story-video",
    label: "故事视频",
    skillName: "story-video-generation",
    formMarker: STORY_VIDEO_FORM_MARKER,
    confirmationMessage: "我需要先确认故事视频素材包的核心信息，填完后我会继续生成。",
    preview: "填写主题、时长和面向对象，先生成分镜与素材包。",
    suggestionLabels: ["故事视频", "Story video"],
    shouldCollectFields: shouldShowStoryVideoFormForMessage,
  },
];

export function getScenarioBySuggestionLabel(
  label: string | undefined,
): ScenarioEntry | undefined {
  if (!label) {
    return undefined;
  }
  return SCENARIO_ENTRIES.find((scenario) =>
    scenario.suggestionLabels.includes(label),
  );
}

export function getScenarioForMessage(
  message: string,
): ScenarioEntry | undefined {
  return SCENARIO_ENTRIES.find((scenario) =>
    scenario.shouldCollectFields(message),
  );
}

export * from "./teaching-design";
export * from "./story-video";
