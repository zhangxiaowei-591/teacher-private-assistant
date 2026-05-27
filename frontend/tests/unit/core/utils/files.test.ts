import { expect, test } from "vitest";

import {
  checkCodeFile,
  getFileExtensionDisplayName,
  isImageFile,
} from "@/core/utils/files";

test("detects markdown artifacts as previewable code files", () => {
  expect(checkCodeFile("/mnt/user-data/outputs/故事视频素材包.md")).toEqual({
    isCodeFile: true,
    language: "markdown",
  });
});

test("detects generated reference images separately from code files", () => {
  const filepath = "/mnt/user-data/outputs/story-video-ref-01.png";

  expect(isImageFile(filepath)).toBe(true);
  expect(checkCodeFile(filepath)).toEqual({
    isCodeFile: false,
    language: null,
  });
  expect(getFileExtensionDisplayName(filepath)).toBe("PNG");
});

test("does not treat Word downloads as image artifacts", () => {
  expect(isImageFile("/mnt/user-data/outputs/故事视频素材包.docx")).toBe(false);
  expect(getFileExtensionDisplayName("/mnt/user-data/outputs/故事视频素材包.docx")).toBe(
    "Word",
  );
});
