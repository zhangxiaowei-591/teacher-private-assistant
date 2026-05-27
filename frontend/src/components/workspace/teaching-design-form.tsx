"use client";

import { BookOpenIcon, ChevronDownIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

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
  findTextbookForDraft,
  getChaptersByTextbookId,
  getStageSubjectOptions,
  getTextbookById,
  getTextbooks,
  getTextbookVersions,
  parseStageSubject,
  uniqueSorted,
  type K12Textbook,
} from "@/core/catalog/k12";
import {
  buildTeachingDesignPrompt,
  extractTeachingDesignDraftFromText,
  TEACHING_DESIGN_CLASS_HOURS,
  TEACHING_DESIGN_DEFAULT_DRAFT,
  TEACHING_DESIGN_OBJECTIVE_OPTIONS,
  type TeachingDesignDraft,
  type TeachingDesignScope,
} from "@/core/scenarios";
import { useLocalSettings } from "@/core/settings";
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

type ChoiceOption = string | { value: string; label: string };

function normalizeChoiceOption(option: ChoiceOption) {
  return typeof option === "string" ? { value: option, label: option } : option;
}

function ChoiceSelect({
  title,
  value,
  placeholder,
  options,
  disabled,
  editing,
  onEdit,
  onCustomInput,
  onChange,
}: {
  title: string;
  value: string;
  placeholder: string;
  options: ChoiceOption[];
  disabled?: boolean;
  editing?: boolean;
  onEdit?: () => void;
  onCustomInput?: (value: string) => void;
  onChange: (value: string) => void;
}) {
  if (editing) {
    return (
      <Input
        className="h-10 rounded-lg border-blue-500 bg-white text-sm shadow-xs focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-100 dark:bg-neutral-950 dark:focus-visible:ring-blue-950"
        value={value}
        placeholder="请输入"
        autoFocus
        onChange={(event) => onCustomInput?.(event.currentTarget.value)}
      />
    );
  }

  const normalizedOptions = options.map(normalizeChoiceOption);

  if (normalizedOptions.length === 0) {
    return (
      <button
        className={cn(
          "border-input flex h-10 w-full cursor-pointer items-center justify-between rounded-lg border bg-white px-3 text-left text-sm shadow-xs transition-colors hover:border-blue-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none dark:bg-neutral-950 dark:focus:ring-blue-950",
          value
            ? "text-neutral-950 dark:text-neutral-50"
            : "text-muted-foreground",
        )}
        type="button"
        disabled={disabled}
        onClick={onEdit}
      >
        <span className="line-clamp-1">{value || placeholder}</span>
        <ChevronDownIcon className="text-muted-foreground size-4 opacity-50" />
      </button>
    );
  }

  return (
    <Select value={value} disabled={disabled} onValueChange={onChange}>
      <SelectTrigger className="h-10 w-full rounded-lg border-neutral-200 bg-white text-sm shadow-xs transition-colors focus:border-blue-500 focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-100 data-[state=open]:border-blue-500 dark:border-neutral-800 dark:bg-neutral-950 dark:focus-visible:ring-blue-950">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="min-w-[var(--radix-select-trigger-width)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
            {title}
          </div>
          <button
            className="cursor-pointer text-sm font-semibold text-blue-600 hover:text-blue-700"
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              onEdit?.();
            }}
            onClick={(event) => {
              event.preventDefault();
              onEdit?.();
            }}
          >
            自己编辑
          </button>
        </div>
        {normalizedOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ScopeStampIcon({ selected }: { selected: boolean }) {
  return (
    <svg
      className={cn(
        "size-8",
        selected ? "text-[#11dbb7]" : "text-neutral-200 dark:text-neutral-700",
      )}
      viewBox="0 0 1024 1024"
      aria-hidden="true"
    >
      <path
        d="M512 64C264.576 64 64 264.576 64 512s200.576 448 448 448 448-200.576 448-448S759.424 64 512 64z m271.529 719.529c-35.286 35.287-76.359 62.983-122.078 82.321C614.15 885.856 563.868 896 512 896c-51.868 0-102.15-10.144-149.451-30.15-45.719-19.337-86.792-47.034-122.078-82.321-35.287-35.286-62.983-76.359-82.321-122.078C138.144 614.15 128 563.868 128 512s10.144-102.15 30.15-149.451c19.337-45.719 47.034-86.792 82.321-122.078 35.286-35.287 76.359-62.983 122.078-82.321C409.85 138.144 460.132 128 512 128c51.868 0 102.15 10.144 149.451 30.15 45.719 19.337 86.792 47.034 122.078 82.321 35.287 35.286 62.983 76.359 82.321 122.078C885.856 409.85 896 460.132 896 512s-10.144 102.15-30.15 149.451c-19.338 45.718-47.034 86.792-82.321 122.078z"
        fill="currentColor"
      />
      <path
        d="M707.576 362.526L448.465 621.637 316.424 489.596c-12.497-12.497-32.758-12.497-45.255 0s-12.497 32.758 0 45.255l154.668 154.668c6.249 6.249 14.438 9.373 22.627 9.373s16.379-3.124 22.627-9.373L752.83 407.781c12.497-12.497 12.497-32.758 0-45.255-12.496-12.497-32.758-12.497-45.254 0z"
        fill="currentColor"
      />
    </svg>
  );
}

export function TeachingDesignForm({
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
  const [localSettings] = useLocalSettings();
  const [draft, setDraft] = useState<TeachingDesignDraft>(
    TEACHING_DESIGN_DEFAULT_DRAFT,
  );
  const [customFields, setCustomFields] = useState<
    Partial<Record<keyof TeachingDesignDraft, boolean>>
  >({});
  const teachingAssignments = useMemo(
    () =>
      localSettings.personalInfo.teachingAssignments.filter(
        (assignment) =>
          assignment.stage &&
          assignment.subject &&
          assignment.textbookVersion &&
          assignment.textbookId,
      ),
    [localSettings.personalInfo.teachingAssignments],
  );

  useEffect(() => {
    if (!initialRequest?.trim()) {
      return;
    }
    const extracted = extractTeachingDesignDraftFromText(initialRequest);
    setDraft({
      ...TEACHING_DESIGN_DEFAULT_DRAFT,
      ...extracted,
    });
    const { stage, subject } = parseStageSubject(extracted.stageSubject);
    const inferredTextbookOptions = getTextbooks({
      stage,
      subject,
      textbookVersion: extracted.textbookVersion,
    }).map((textbook) => textbook.textbook_name);
    const inferredTextbook = findTextbookForDraft("", extracted.textbook, {
      stage,
      subject,
      textbookVersion: extracted.textbookVersion,
    });
    const inferredChapterOptions = inferredTextbook
      ? getChaptersByTextbookId(inferredTextbook.textbook_id).map(
          (chapter) => chapter.chapter_title,
        )
      : [];
    setCustomFields({
      stageSubject:
        Boolean(extracted.stageSubject) &&
        !getStageSubjectOptions(teachingAssignments).includes(
          extracted.stageSubject,
        ),
      textbookVersion:
        Boolean(extracted.textbookVersion) &&
        !getTextbookVersions({ stage, subject }).includes(
          extracted.textbookVersion,
        ),
      textbook:
        Boolean(extracted.textbook) &&
        !inferredTextbookOptions.includes(extracted.textbook),
      chapter:
        Boolean(extracted.chapter) &&
        !inferredChapterOptions.includes(extracted.chapter),
      classHours:
        Boolean(extracted.classHours) &&
        !TEACHING_DESIGN_CLASS_HOURS.includes(extracted.classHours),
    });
  }, [initialRequest, teachingAssignments]);

  const { stage, subject } = parseStageSubject(draft.stageSubject);
  const stageSubjectOptions = getStageSubjectOptions(teachingAssignments);
  const filteredAssignments = teachingAssignments.filter((assignment) => {
    if (stage && assignment.stage !== stage) return false;
    if (subject && assignment.subject !== subject) return false;
    return true;
  });
  const textbookVersionOptions =
    teachingAssignments.length > 0
      ? uniqueSorted(
          filteredAssignments.map((assignment) => assignment.textbookVersion),
        )
      : getTextbookVersions({ stage, subject });
  const textbookRecords: K12Textbook[] =
    teachingAssignments.length > 0
      ? filteredAssignments
          .filter(
            (assignment) =>
              !draft.textbookVersion ||
              assignment.textbookVersion === draft.textbookVersion,
          )
          .map((assignment) => getTextbookById(assignment.textbookId))
          .filter((textbook): textbook is K12Textbook => Boolean(textbook))
      : getTextbooks({
          stage,
          subject,
          textbookVersion: draft.textbookVersion,
        });
  const textbookOptions = textbookRecords.map((textbook) => ({
    value: textbook.textbook_id,
    label: textbook.textbook_name,
  }));
  const selectedTextbook = findTextbookForDraft(
    draft.textbookId,
    draft.textbook,
    {
      stage,
      subject,
      textbookVersion: draft.textbookVersion,
    },
  );
  const chapterOptions = selectedTextbook
    ? getChaptersByTextbookId(selectedTextbook.textbook_id).map(
        (chapter) => chapter.chapter_title,
      )
    : [];

  const canConfirm = Boolean(
    draft.stageSubject &&
    draft.textbookVersion &&
    draft.textbook &&
    draft.chapter &&
    draft.classHours &&
    draft.scopes.length > 0,
  );

  const updateDraft = <K extends keyof TeachingDesignDraft>(
    key: K,
    value: TeachingDesignDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));

  const activateCustomField = (
    key:
      | "stageSubject"
      | "textbookVersion"
      | "textbook"
      | "chapter"
      | "classHours",
  ) => {
    setCustomFields((current) => ({ ...current, [key]: true }));
    if (key === "textbookVersion") {
      setDraft((current) => ({
        ...current,
        textbookVersion: "",
        textbook: "",
        chapter: "",
      }));
      return;
    }
    if (key === "textbook") {
      setDraft((current) => ({
        ...current,
        textbookId: "",
        textbook: "",
        chapter: "",
      }));
      return;
    }
    updateDraft(key, "");
  };

  const toggleScope = (scope: TeachingDesignScope) => {
    setDraft((current) => ({
      ...current,
      scopes: current.scopes.includes(scope)
        ? current.scopes.filter((item) => item !== scope)
        : [...current.scopes, scope],
    }));
  };

  const toggleObjective = (objective: string) => {
    setDraft((current) => ({
      ...current,
      objectiveFocus: current.objectiveFocus.includes(objective)
        ? current.objectiveFocus.filter((item) => item !== objective)
        : [...current.objectiveFocus, objective],
    }));
  };

  return (
    <section
      className={cn(
        "w-full text-left",
        surface === "message"
          ? "rounded-2xl border bg-white p-4 shadow-sm dark:bg-neutral-950"
          : "px-0",
        className,
      )}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <BookOpenIcon className="size-4 text-blue-600" />
            <h2 className="text-lg leading-tight font-semibold">
              教学设计信息
            </h2>
          </div>
          <p className="mt-2 text-sm text-neutral-500">
            请确认教学设计关键信息。
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div>
          <FieldLabel required>学段学科</FieldLabel>
          <ChoiceSelect
            title="学段学科"
            value={draft.stageSubject}
            placeholder="请选择学段和学科"
            options={stageSubjectOptions}
            editing={customFields.stageSubject}
            onEdit={() => activateCustomField("stageSubject")}
            onCustomInput={(value) => updateDraft("stageSubject", value)}
            onChange={(value) => {
              setCustomFields((current) => ({
                ...current,
                stageSubject: false,
                textbookVersion: false,
                textbook: false,
                chapter: false,
              }));
              setDraft((current) => ({
                ...current,
                stageSubject: value,
                textbookVersion: "",
                textbookId: "",
                textbook: "",
                chapter: "",
              }));
            }}
          />
        </div>
        <div>
          <FieldLabel required>教材版本</FieldLabel>
          <ChoiceSelect
            title="教材版本"
            value={draft.textbookVersion}
            placeholder="请选择教材版本"
            options={textbookVersionOptions}
            editing={customFields.textbookVersion}
            onEdit={() => activateCustomField("textbookVersion")}
            onCustomInput={(value) =>
              setDraft((current) => ({
                ...current,
                textbookVersion: value,
                textbookId: "",
                textbook: "",
                chapter: "",
              }))
            }
            onChange={(value) => {
              setCustomFields((current) => ({
                ...current,
                textbookVersion: false,
                textbook: false,
                chapter: false,
              }));
              setDraft((current) => ({
                ...current,
                textbookVersion: value,
                textbookId: "",
                textbook: "",
                chapter: "",
              }));
            }}
          />
        </div>
        <div>
          <FieldLabel required>教材</FieldLabel>
          <ChoiceSelect
            title="教材"
            value={draft.textbookId || draft.textbook}
            placeholder="请选择具体教材"
            options={textbookOptions}
            editing={customFields.textbook}
            onEdit={() => activateCustomField("textbook")}
            onCustomInput={(value) =>
              setDraft((current) => ({
                ...current,
                textbookId: "",
                textbook: value,
                chapter: "",
              }))
            }
            onChange={(value) => {
              const textbook = getTextbookById(value);
              setCustomFields((current) => ({
                ...current,
                textbook: false,
                chapter: false,
              }));
              setDraft((current) => ({
                ...current,
                textbookId: textbook?.textbook_id ?? "",
                textbook: textbook?.textbook_name ?? value,
                chapter: "",
              }));
            }}
          />
        </div>
        <div className="md:col-span-2">
          <FieldLabel required>章节</FieldLabel>
          <ChoiceSelect
            title="章节"
            value={draft.chapter}
            placeholder="请选择教材章节"
            options={chapterOptions}
            editing={customFields.chapter}
            onEdit={() => activateCustomField("chapter")}
            onCustomInput={(value) => updateDraft("chapter", value)}
            onChange={(value) => {
              setCustomFields((current) => ({ ...current, chapter: false }));
              updateDraft("chapter", value);
            }}
          />
        </div>
        <div>
          <FieldLabel required>课时</FieldLabel>
          <ChoiceSelect
            title="课时"
            value={draft.classHours}
            placeholder="请选择课时"
            options={TEACHING_DESIGN_CLASS_HOURS}
            editing={customFields.classHours}
            onEdit={() => activateCustomField("classHours")}
            onCustomInput={(value) => updateDraft("classHours", value)}
            onChange={(value) => {
              setCustomFields((current) => ({ ...current, classHours: false }));
              updateDraft("classHours", value);
            }}
          />
        </div>
      </div>

      <div className="mt-4">
        <FieldLabel required>输出范围</FieldLabel>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["教案", "学案", "作业设计"] as TeachingDesignScope[]).map(
            (scope) => {
              const selected = draft.scopes.includes(scope);
              return (
                <button
                  key={scope}
                  className={cn(
                    "relative flex h-14 items-center justify-center rounded-lg border bg-white pr-12 text-sm font-semibold transition-colors dark:bg-neutral-950",
                    selected
                      ? "border-[#11dbb7] bg-[#f2fffb] text-neutral-950 shadow-xs dark:border-[#11dbb7] dark:bg-[#11dbb7]/10 dark:text-neutral-50"
                      : "border-neutral-200 text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-900",
                  )}
                  type="button"
                  onClick={() => toggleScope(scope)}
                >
                  <span className="absolute top-1/2 right-4 -translate-y-1/2">
                    <ScopeStampIcon selected={selected} />
                  </span>
                  {scope}
                </button>
              );
            },
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div>
          <FieldLabel>学情基础</FieldLabel>
          <Textarea
            className="min-h-20 rounded-lg bg-white dark:bg-neutral-950"
            value={draft.studentProfile}
            placeholder="如：基础较弱、差异较大、已经学过相关概念"
            onChange={(event) =>
              updateDraft("studentProfile", event.currentTarget.value)
            }
          />
        </div>
        <div>
          <FieldLabel>更多要求</FieldLabel>
          <Textarea
            className="min-h-20 rounded-lg bg-white dark:bg-neutral-950"
            value={draft.extraRequirements}
            placeholder="如：更重视活动设计、需要小组合作、控制在 45 分钟"
            onChange={(event) =>
              updateDraft("extraRequirements", event.currentTarget.value)
            }
          />
        </div>
      </div>

      <div className="mt-4">
        <FieldLabel>教学目标侧重（可多选）</FieldLabel>
        <div className="flex flex-wrap gap-2">
          {TEACHING_DESIGN_OBJECTIVE_OPTIONS.map((option) => {
            const selected = draft.objectiveFocus.includes(option);
            return (
              <button
                key={option}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  selected
                    ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200"
                    : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300",
                )}
                type="button"
                onClick={() => toggleObjective(option)}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex justify-end gap-2 border-t pt-4">
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              取消
            </Button>
          )}
          <Button
            disabled={!canConfirm}
            type="button"
            onClick={() => onConfirm(buildTeachingDesignPrompt(draft))}
          >
            确认生成
          </Button>
        </div>
      </div>
    </section>
  );
}
