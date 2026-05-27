"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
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
import {
  getGrades,
  getStageForGrade,
  getSubjects,
  getTextbooks,
  getTextbookVersions,
  type TeachingAssignment,
} from "@/core/catalog/k12";
import { syncPersonalInfoToMemory } from "@/core/memory/personal-info-sync";
import { useLocalSettings } from "@/core/settings";

import { SettingsSection } from "./settings-section";

const EMPTY_VALUE = "__empty__";

function createAssignment(): TeachingAssignment {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `assignment-${Date.now()}`;
  return {
    id,
    stage: "",
    grade: "",
    subject: "",
    textbookVersion: "",
    textbookId: "",
    textbookName: "",
  };
}

function OptionalSelect({
  value,
  placeholder,
  options,
  disabled,
  onChange,
}: {
  value: string;
  placeholder: string;
  options: string[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      value={value || EMPTY_VALUE}
      disabled={disabled}
      onValueChange={(nextValue) =>
        onChange(nextValue === EMPTY_VALUE ? "" : nextValue)
      }
    >
      <SelectTrigger className="h-10 w-full bg-white dark:bg-neutral-950">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={EMPTY_VALUE}>{placeholder}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PersonalInfoSettingsPage() {
  const [settings, setSettings] = useLocalSettings();
  const [saved, setSaved] = useState(false);
  const [isSyncingMemory, setIsSyncingMemory] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const personalInfo = settings.personalInfo;
  const assignments = personalInfo.teachingAssignments;

  const gradeOptions = useMemo(() => getGrades(), []);

  useEffect(() => {
    if (assignments.length === 0) {
      setSettings("personalInfo", {
        ...personalInfo,
        teachingAssignments: [createAssignment()],
      });
    }
  }, [assignments.length, personalInfo, setSettings]);

  const updatePersonalInfo = (next: Partial<typeof settings.personalInfo>) => {
    setSettings("personalInfo", {
      ...personalInfo,
      ...next,
    });
  };

  const updateAssignment = (
    id: string,
    updater: (assignment: TeachingAssignment) => TeachingAssignment,
  ) => {
    updatePersonalInfo({
      teachingAssignments: assignments.map((assignment) =>
        assignment.id === id ? updater(assignment) : assignment,
      ),
    });
  };

  const addAssignment = () => {
    updatePersonalInfo({
      teachingAssignments: [...assignments, createAssignment()],
    });
  };

  const removeAssignment = (id: string) => {
    const nextAssignments = assignments.filter(
      (assignment) => assignment.id !== id,
    );
    updatePersonalInfo({
      teachingAssignments:
        nextAssignments.length > 0 ? nextAssignments : [createAssignment()],
    });
  };

  const saveInfo = async () => {
    setIsSyncingMemory(true);
    setSyncError(null);
    try {
      await syncPersonalInfoToMemory(personalInfo);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSyncingMemory(false);
    }
  };

  return (
    <div className="space-y-8">
      <SettingsSection
        title="个人信息"
        description="维护教师基础信息，后续教学设计会优先使用这里的任课信息。"
      >
        <div className="max-w-3xl space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium">
                用户名 <span className="text-red-500">*</span>
              </span>
              <Input
                value={personalInfo.username}
                placeholder="请输入姓名"
                onChange={(event) =>
                  updatePersonalInfo({ username: event.currentTarget.value })
                }
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium">学校</span>
              <Input
                value={personalInfo.school}
                placeholder="请输入学校，可不填"
                onChange={(event) =>
                  updatePersonalInfo({ school: event.currentTarget.value })
                }
              />
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium">任课信息</div>
                <p className="text-muted-foreground mt-1 text-xs">
                  可添加多条，教材列表来自 K12 教材目录主数据。
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={addAssignment}
              >
                <PlusIcon className="size-4" />
                添加
              </Button>
            </div>

            <div className="space-y-3">
              {assignments.map((assignment) => {
                const stage = assignment.stage || getStageForGrade(assignment.grade);
                const subjectOptions = assignment.grade
                  ? getSubjects({ stage, grade: assignment.grade })
                  : [];
                const versionOptions =
                  assignment.grade && assignment.subject
                    ? getTextbookVersions({
                        stage,
                        grade: assignment.grade,
                        subject: assignment.subject,
                      })
                    : [];
                const textbookOptions =
                  assignment.grade &&
                  assignment.subject &&
                  assignment.textbookVersion
                    ? getTextbooks({
                        stage,
                        grade: assignment.grade,
                        subject: assignment.subject,
                        textbookVersion: assignment.textbookVersion,
                      })
                    : [];

                return (
                  <div
                    key={assignment.id}
                    className="rounded-lg border bg-white p-3 dark:bg-neutral-950"
                  >
                    <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_1.4fr_auto]">
                      <OptionalSelect
                        value={assignment.grade}
                        placeholder="年级"
                        options={gradeOptions}
                        onChange={(grade) => {
                          const nextStage = getStageForGrade(grade);
                          updateAssignment(assignment.id, (current) => ({
                            ...current,
                            stage: nextStage,
                            grade,
                            subject: "",
                            textbookVersion: "",
                            textbookId: "",
                            textbookName: "",
                          }));
                        }}
                      />
                      <OptionalSelect
                        value={assignment.subject}
                        placeholder="学科"
                        options={subjectOptions}
                        disabled={!assignment.grade}
                        onChange={(subject) =>
                          updateAssignment(assignment.id, (current) => ({
                            ...current,
                            subject,
                            textbookVersion: "",
                            textbookId: "",
                            textbookName: "",
                          }))
                        }
                      />
                      <OptionalSelect
                        value={assignment.textbookVersion}
                        placeholder="教材版本"
                        options={versionOptions}
                        disabled={!assignment.subject}
                        onChange={(textbookVersion) =>
                          updateAssignment(assignment.id, (current) => ({
                            ...current,
                            textbookVersion,
                            textbookId: "",
                            textbookName: "",
                          }))
                        }
                      />
                      <Select
                        value={assignment.textbookId || EMPTY_VALUE}
                        disabled={!assignment.textbookVersion}
                        onValueChange={(textbookId) => {
                          const textbook = textbookOptions.find(
                            (item) => item.textbook_id === textbookId,
                          );
                          updateAssignment(assignment.id, (current) => ({
                            ...current,
                            textbookId:
                              textbookId === EMPTY_VALUE ? "" : textbookId,
                            textbookName: textbook?.textbook_name ?? "",
                          }));
                        }}
                      >
                        <SelectTrigger className="h-10 w-full bg-white dark:bg-neutral-950">
                          <SelectValue placeholder="教材" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={EMPTY_VALUE}>教材</SelectItem>
                          {textbookOptions.map((textbook) => (
                            <SelectItem
                              key={textbook.textbook_id}
                              value={textbook.textbook_id}
                            >
                              {textbook.textbook_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="删除任课信息"
                        onClick={() => removeAssignment(assignment.id)}
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t pt-4">
            {syncError && (
              <span className="text-destructive text-sm">
                个人信息已保存在本地，记忆同步失败：{syncError}
              </span>
            )}
            {saved && (
              <span className="text-sm text-green-600">
                已更新并同步到记忆
              </span>
            )}
            <Button
              type="button"
              disabled={isSyncingMemory}
              onClick={() => void saveInfo()}
            >
              {isSyncingMemory ? "同步中..." : "更新信息"}
            </Button>
          </div>
        </div>
      </SettingsSection>
    </div>
  );
}
