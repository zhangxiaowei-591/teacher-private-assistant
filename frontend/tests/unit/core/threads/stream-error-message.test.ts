import { expect, test } from "vitest";

import { getStreamErrorMessage } from "@/core/threads/hooks";

test("formats data inspection stream errors without exposing provider internals", () => {
  const message = getStreamErrorMessage(
    "LLM request failed: Error code: 400 - {'error': {'message': '<400> InternalError.Algo.DataInspectionFailed: Input text data may contain inappropriate content', 'code': 'data_inspection_failed', 'request_id': 'abc'}}",
  );

  expect(message).toContain("内容安全检查");
  expect(message).toContain("缩小输出范围");
  expect(message).not.toContain("request_id");
  expect(message).not.toContain("InternalError");
});

test("formats common provider account and busy errors", () => {
  expect(getStreamErrorMessage("insufficient_quota")).toContain("额度");
  expect(getStreamErrorMessage("invalid api key")).toContain("认证失败");
  expect(getStreamErrorMessage("server busy")).toContain("暂时繁忙");
});

test("preserves unknown stream errors", () => {
  expect(getStreamErrorMessage(new Error("unexpected network failure"))).toBe(
    "unexpected network failure",
  );
});
