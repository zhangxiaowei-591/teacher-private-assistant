"use client";

import { VideoIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  buildStoryVideoPrompt,
  extractStoryVideoDraftFromText,
  STORY_VIDEO_DEFAULT_DRAFT,
  STORY_VIDEO_DURATION_OPTIONS,
  type StoryVideoDraft,
} from "@/core/scenarios";
import { cn } from "@/lib/utils";

function FieldLabel({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div className="mb-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
      {children}
      {required && <span className="ml-1 text-blue-600">*</span>}
    </div>
  );
}

export function StoryVideoForm({
  className,
  initialRequest,
  surface = "message",
  onCancel,
  onConfirm,
}: {
  className?: string;
  initialRequest?: string;
  surface?: "message" | "dialog";
  onCancel?: () => void;
  onConfirm: (prompt: string) => void;
}) {
  const [draft, setDraft] = useState<StoryVideoDraft>(
    STORY_VIDEO_DEFAULT_DRAFT,
  );

  useEffect(() => {
    if (!initialRequest?.trim()) {
      return;
    }
    setDraft(extractStoryVideoDraftFromText(initialRequest));
  }, [initialRequest]);

  const requiredComplete = Boolean(
    draft.topic.trim() && draft.duration.trim() && draft.audience.trim(),
  );
  const compact = surface === "message";

  return (
    <div
      className={cn(
        "border-border bg-background rounded-xl border p-4 shadow-sm",
        !compact && "border-0 p-0 shadow-none",
        className,
      )}
    >
      <div className="mb-4 flex items-center gap-2">
        <VideoIcon className="size-5 text-blue-600" />
        <div>
          <div className="text-base font-semibold">故事视频信息</div>
          <div className="text-muted-foreground text-sm">
            只填写核心信息，其余风格、画幅、字幕和输出结构由 AI 判断。
          </div>
        </div>
      </div>

      <div className="grid gap-4">
        <div>
          <FieldLabel required>主题内容</FieldLabel>
          <Textarea
            className="min-h-24 resize-y rounded-lg"
            value={draft.topic}
            placeholder="如：二年级观察物体（一）的课堂导入故事；《藤野先生》背景故事；三年级英语 Unit 1 绘本视频"
            onChange={(event) => {
              const topic = event.currentTarget.value;
              setDraft((current) => ({
                ...current,
                topic,
              }));
            }}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel required>时长</FieldLabel>
            <Select
              value={draft.duration}
              onValueChange={(duration) =>
                setDraft((current) => ({ ...current, duration }))
              }
            >
              <SelectTrigger className="h-10 rounded-lg bg-white dark:bg-neutral-950">
                <SelectValue placeholder="请选择时长" />
              </SelectTrigger>
              <SelectContent>
                {STORY_VIDEO_DURATION_OPTIONS.map((duration) => (
                  <SelectItem key={duration} value={duration}>
                    {duration}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <FieldLabel required>面向对象</FieldLabel>
            <Input
              className="h-10 rounded-lg bg-white dark:bg-neutral-950"
              value={draft.audience}
              placeholder="如：小学二年级学生、初中八年级学生"
              onChange={(event) => {
                const audience = event.currentTarget.value;
                setDraft((current) => ({
                  ...current,
                  audience,
                }));
              }}
            />
          </div>
        </div>

        <div>
          <FieldLabel>补充要求（可选）</FieldLabel>
          <Textarea
            className="min-h-20 resize-y rounded-lg"
            value={draft.extraRequirements}
            placeholder="如：中英双语字幕、绘本风格、不要太卡通、用于课堂导入、需要配套提问"
            onChange={(event) => {
              const extraRequirements = event.currentTarget.value;
              setDraft((current) => ({
                ...current,
                extraRequirements,
              }));
            }}
          />
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t pt-4">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            取消
          </Button>
        )}
        <Button
          type="button"
          disabled={!requiredComplete}
          onClick={() => onConfirm(buildStoryVideoPrompt(draft))}
        >
          确认生成
        </Button>
      </div>
    </div>
  );
}
