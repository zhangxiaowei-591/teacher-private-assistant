import { expect, test } from "vitest";

import { resolveArtifactURL, urlOfArtifact } from "@/core/artifacts/utils";

test("encodes artifact path segments for preview and download URLs", () => {
  const filepath = "/mnt/user-data/outputs/角的初步认识（一） 教案.md";

  expect(urlOfArtifact({ filepath, threadId: "thread-1" })).toBe(
    "/api/threads/thread-1/artifacts/mnt/user-data/outputs/%E8%A7%92%E7%9A%84%E5%88%9D%E6%AD%A5%E8%AE%A4%E8%AF%86%EF%BC%88%E4%B8%80%EF%BC%89%20%E6%95%99%E6%A1%88.md",
  );
  expect(
    urlOfArtifact({ filepath, threadId: "thread-1", download: true }),
  ).toBe(
    "/api/threads/thread-1/artifacts/mnt/user-data/outputs/%E8%A7%92%E7%9A%84%E5%88%9D%E6%AD%A5%E8%AE%A4%E8%AF%86%EF%BC%88%E4%B8%80%EF%BC%89%20%E6%95%99%E6%A1%88.md?download=true",
  );
});

test("encodes artifact links embedded in markdown content", () => {
  expect(
    resolveArtifactURL(
      "/mnt/user-data/outputs/背影第一课时教案.md",
      "thread-2",
    ),
  ).toBe(
    "/api/threads/thread-2/artifacts/mnt/user-data/outputs/%E8%83%8C%E5%BD%B1%E7%AC%AC%E4%B8%80%E8%AF%BE%E6%97%B6%E6%95%99%E6%A1%88.md",
  );
});
