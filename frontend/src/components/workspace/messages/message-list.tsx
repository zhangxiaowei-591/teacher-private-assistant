import type { Message } from "@langchain/langgraph-sdk";
import type { BaseStream } from "@langchain/langgraph-sdk/react";
import {
  ChevronUpIcon,
  DownloadIcon,
  FileTextIcon,
  Loader2Icon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";

import {
  Conversation,
  ConversationContent,
} from "@/components/ai-elements/conversation";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/hooks";
import {
  buildTokenDebugSteps,
  type TokenUsageInlineMode,
} from "@/core/messages/usage-model";
import {
  extractContentFromMessage,
  extractPresentFilesFromMessage,
  extractReasoningContentFromMessage,
  extractTextFromMessage,
  getAssistantTurnUsageMessages,
  getMessageGroups,
  hasContent,
  hasPresentFiles,
  hasReasoning,
} from "@/core/messages/utils";
import { useRehypeSplitWordsIntoSpans } from "@/core/rehype";
import type { Subtask } from "@/core/tasks";
import { useUpdateSubtask } from "@/core/tasks/context";
import type { AgentThreadState } from "@/core/threads";
import {
  exportMarkdownAsMarkdownDocument,
  exportMarkdownAsWordDocument,
} from "@/core/threads/export";
import type { Todo } from "@/core/todos";
import { cn } from "@/lib/utils";

import { ArtifactFileList } from "../artifacts/artifact-file-list";
import { CopyButton } from "../copy-button";
import { StreamingIndicator } from "../streaming-indicator";
import { TodoList } from "../todo-list";

import { MarkdownContent } from "./markdown-content";
import { MessageGroup } from "./message-group";
import { MessageListItem } from "./message-list-item";
import {
  MessageTokenUsageDebugList,
  MessageTokenUsageList,
} from "./message-token-usage";
import { MessageListSkeleton } from "./skeleton";
import { SubtaskCard } from "./subtask-card";

export const MESSAGE_LIST_DEFAULT_PADDING_BOTTOM = 24;

const LOAD_MORE_HISTORY_THROTTLE_MS = 1200;

function isTeachingDesignDocumentContent(content: string): boolean {
  const normalized = content.trim();
  if (normalized.length < 300) {
    return false;
  }
  if (
    normalized.includes("教学设计信息已确认") ||
    normalized.includes("已确认信息：") ||
    normalized.includes("任务已开始，过程步骤会继续展示")
  ) {
    return false;
  }
  const hasDocumentTitle =
    /^#\s+.*(教学设计|教案|学案|作业设计)/m.test(normalized) ||
    /^#{1,3}\s+《.+》(教学设计|教案|学案|作业设计)/m.test(normalized);
  const sectionSignals = [
    "基本信息",
    "教材与内容分析",
    "教材分析",
    "学情分析",
    "教学目标",
    "教学重难点",
    "教学策略",
    "教学过程",
    "教学流程",
    "教学流程总表",
    "教学过程设计",
    "板书设计",
    "课堂评价",
    "学案",
    "作业设计",
    "使用说明",
  ];
  const matchedSectionCount = sectionSignals.filter((signal) =>
    normalized.includes(signal),
  ).length;

  return (
    hasDocumentTitle ||
    normalized.includes("# 教学设计总览") ||
    normalized.includes("# 教案") ||
    normalized.includes("# 学案") ||
    normalized.includes("## 教案") ||
    normalized.includes("## 学案") ||
    normalized.includes("一、教学目标") ||
    (normalized.includes("教学目标") && normalized.includes("教学过程")) ||
    (normalized.includes("教学框架") && normalized.includes("教学过程设计")) ||
    (matchedSectionCount >= 4 &&
      normalized.includes("教学目标") &&
      (normalized.includes("教学过程") || normalized.includes("教学流程")))
  );
}

function teachingDesignDocumentTitle(content: string): string {
  const heading = /^#{1,3}\s+(.+)$/m.exec(content);
  const title = heading?.[1]?.replace(/\*\*/g, "").trim();
  return title && title.length > 0 ? title : "教学设计文档";
}

function LoadMoreHistoryIndicator({
  isLoading,
  hasMore,
  loadMore,
}: {
  isLoading?: boolean;
  hasMore?: boolean;
  loadMore?: () => void;
}) {
  const { t } = useI18n();
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLoadRef = useRef(0);

  const throttledLoadMore = useCallback(() => {
    if (!hasMore || isLoading) {
      return;
    }

    const now = Date.now();
    const remaining =
      LOAD_MORE_HISTORY_THROTTLE_MS - (now - lastLoadRef.current);

    if (remaining <= 0) {
      lastLoadRef.current = now;
      loadMore?.();
      return;
    }

    if (timeoutRef.current) {
      return;
    }

    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      if (!hasMore || isLoading) {
        return;
      }
      lastLoadRef.current = Date.now();
      loadMore?.();
    }, remaining);
  }, [hasMore, isLoading, loadMore]);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!element || !hasMore) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          throttledLoadMore();
        }
      },
      {
        rootMargin: "120px 0px 0px 0px",
      },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [hasMore, throttledLoadMore]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  if (!hasMore && !isLoading) {
    return null;
  }

  return (
    <div ref={sentinelRef} className="flex w-full justify-center">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-muted-foreground hover:text-foreground rounded-full px-3"
        disabled={(isLoading ?? false) || !hasMore}
        onClick={throttledLoadMore}
      >
        {isLoading ? (
          <>
            <Loader2Icon className="mr-2 size-4 animate-spin" />
            {t.common.loading}
          </>
        ) : (
          <>
            <ChevronUpIcon className="mr-2 size-4" />
            {t.common.loadMore}
          </>
        )}
      </Button>
    </div>
  );
}

export function MessageList({
  className,
  threadId,
  thread,
  paddingBottom = MESSAGE_LIST_DEFAULT_PADDING_BOTTOM,
  tokenUsageInlineMode = "off",
  hasMoreHistory,
  loadMoreHistory,
  isHistoryLoading,
  todos = [],
  onStoryVideoConfirm,
  onTeachingDesignConfirm,
}: {
  className?: string;
  threadId: string;
  thread: BaseStream<AgentThreadState>;
  paddingBottom?: number;
  tokenUsageInlineMode?: TokenUsageInlineMode;
  hasMoreHistory?: boolean;
  loadMoreHistory?: () => void;
  isHistoryLoading?: boolean;
  todos?: Todo[];
  onStoryVideoConfirm?: (prompt: string) => void;
  onTeachingDesignConfirm?: (prompt: string) => void;
}) {
  const { t } = useI18n();
  const rehypePlugins = useRehypeSplitWordsIntoSpans(thread.isLoading);
  const updateSubtask = useUpdateSubtask();
  const messages = thread.messages;
  const groupedMessages = getMessageGroups(messages);
  const turnUsageMessagesByGroupIndex =
    getAssistantTurnUsageMessages(groupedMessages);
  const tokenDebugSteps = useMemo(
    () => buildTokenDebugSteps(messages, t),
    [messages, t],
  );
  const todoListTitle = useMemo(() => {
    const joinedTodos = todos.map((todo) => todo.content ?? "").join(" ");
    return /教学设计|教案|学案|作业/.test(joinedTodos)
      ? "教学设计进度"
      : /故事视频|分镜|素材包|视频/.test(joinedTodos)
        ? "故事视频进度"
      : "任务步骤";
  }, [todos]);
  const hasScenarioTodos = useMemo(() => {
    const joinedTodos = todos.map((todo) => todo.content ?? "").join(" ");
    return /教学设计|教案|学案|作业|故事视频|分镜|素材包|视频/.test(
      joinedTodos,
    );
  }, [todos]);
  const todoAnchorGroupIndex = useMemo(() => {
    if (todos.length === 0) {
      return -1;
    }
    for (let index = groupedMessages.length - 1; index >= 0; index -= 1) {
      if (groupedMessages[index]?.type === "human") {
        return index;
      }
    }
    return -1;
  }, [groupedMessages, todos.length]);

  const renderAssistantActions = useCallback(
    (messages: Message[]) => {
      const clipboardData = [...messages]
        .reverse()
        .filter((message) => message.type === "ai")
        .map((message) => {
          const content = extractContentFromMessage(message);
          return content ?? extractReasoningContentFromMessage(message) ?? "";
        })
        .find((content) => content.length > 0);

      if (!clipboardData) {
        return null;
      }

      return (
        <div className="mt-2 flex justify-start gap-1 opacity-0 transition-opacity delay-200 duration-300 group-hover/assistant-turn:opacity-100">
          <CopyButton clipboardData={clipboardData} />
          <Button
            size="icon-sm"
            type="button"
            variant="ghost"
            title={t.common.exportAsWord}
            onClick={() => {
              exportMarkdownAsWordDocument(clipboardData, "教学设计");
              toast.success(t.common.exportSuccess);
            }}
          >
            <DownloadIcon size={12} />
          </Button>
        </div>
      );
    },
    [t.common.exportAsWord, t.common.exportSuccess],
  );

  const renderAssistantDocumentCard = useCallback(
    (messages: Message[]) => {
      const content = [...messages]
        .reverse()
        .filter((message) => message.type === "ai")
        .map((message) => extractContentFromMessage(message) ?? "")
        .find(isTeachingDesignDocumentContent);

      if (!content) {
        return null;
      }

      const title = teachingDesignDocumentTitle(content);
      const files = [
        {
          filename: `${title}.md`,
          description: "Markdown 文件",
          onDownload: () => exportMarkdownAsMarkdownDocument(content, title),
        },
        {
          filename: `${title}.docx`,
          description: "Word 文档",
          onDownload: () => exportMarkdownAsWordDocument(content, title),
        },
      ];

      return (
        <div className="border-border bg-muted/30 mt-4 overflow-hidden rounded-lg border">
          {files.map((file, index) => (
            <div
              key={file.filename}
              className={cn(
                "flex items-center justify-between gap-3 p-3",
                index > 0 && "border-border border-t",
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="bg-background flex size-9 shrink-0 items-center justify-center rounded-md border">
                  <FileTextIcon className="text-muted-foreground size-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {file.filename}
                  </div>
                  <div className="text-muted-foreground text-xs">
                    {file.description}
                  </div>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  file.onDownload();
                  toast.success(t.common.exportSuccess);
                }}
              >
                <DownloadIcon className="size-4" />
                {t.common.download}
              </Button>
            </div>
          ))}
        </div>
      );
    },
    [t.common.download, t.common.exportSuccess],
  );

  const renderTokenUsage = useCallback(
    ({
      messages,
      turnUsageMessages,
      inlineDebug = true,
      debugMessageIds,
    }: {
      messages: Message[];
      turnUsageMessages?: Message[] | null;
      inlineDebug?: boolean;
      debugMessageIds?: string[];
    }) => {
      if (tokenUsageInlineMode === "per_turn") {
        return (
          <MessageTokenUsageList
            enabled={true}
            isLoading={thread.isLoading}
            messages={turnUsageMessages ?? []}
          />
        );
      }

      if (tokenUsageInlineMode === "step_debug" && inlineDebug) {
        const messageIds = new Set(
          debugMessageIds ??
            messages
              .filter((message) => message.type === "ai")
              .map((message) => message.id)
              .filter((id): id is string => typeof id === "string"),
        );
        return (
          <MessageTokenUsageDebugList
            enabled={true}
            isLoading={thread.isLoading}
            steps={tokenDebugSteps.filter((step) =>
              messageIds.has(step.messageId),
            )}
          />
        );
      }

      return null;
    },
    [thread.isLoading, tokenDebugSteps, tokenUsageInlineMode],
  );

  if (thread.isThreadLoading && messages.length === 0) {
    return <MessageListSkeleton />;
  }

  return (
    <Conversation
      className={cn("flex size-full flex-col justify-center", className)}
    >
      <ConversationContent className="mx-auto w-full max-w-(--container-width-md) gap-8 pt-8">
        <LoadMoreHistoryIndicator
          isLoading={isHistoryLoading}
          hasMore={hasMoreHistory}
          loadMore={loadMoreHistory}
        />
        {groupedMessages.map((group, groupIndex) => {
          const turnUsageMessages = turnUsageMessagesByGroupIndex[groupIndex];
          const previousGroup = groupedMessages[groupIndex - 1];
          const nextGroup = groupedMessages[groupIndex + 1];
          const deferredPresentFiles =
            previousGroup?.type === "assistant:present-files"
              ? previousGroup.messages.flatMap((message) =>
                  hasPresentFiles(message)
                    ? extractPresentFilesFromMessage(message)
                    : [],
                )
              : [];
          const shouldDeferPresentFiles =
            group.type === "assistant:present-files" &&
            nextGroup?.type === "assistant";
          const shouldHideProcessingGroup =
            hasScenarioTodos && group.type === "assistant:processing";

          if (shouldHideProcessingGroup) {
            return null;
          }

          if (group.type === "human" || group.type === "assistant") {
            return (
              <div
                key={group.id}
                className={cn(
                  "w-full",
                  group.type === "assistant" && "group/assistant-turn",
                )}
              >
                {group.messages.map((msg) => {
                  return (
                    <MessageListItem
                      key={`${group.id}/${msg.id}`}
                      message={msg}
                      isLoading={thread.isLoading}
                      threadId={threadId}
                      showCopyButton={group.type !== "assistant"}
                      onStoryVideoConfirm={onStoryVideoConfirm}
                      onTeachingDesignConfirm={onTeachingDesignConfirm}
                    />
                  );
                })}
                {renderTokenUsage({
                  messages: group.messages,
                  turnUsageMessages,
                })}
                {group.type === "assistant" &&
                  !thread.isLoading &&
                  renderAssistantDocumentCard(group.messages)}
                {group.type === "assistant" &&
                  renderAssistantActions(group.messages)}
                {deferredPresentFiles.length > 0 && (
                  <ArtifactFileList
                    className="mt-4"
                    files={deferredPresentFiles}
                    threadId={threadId}
                  />
                )}
                {groupIndex === todoAnchorGroupIndex && (
                  <TodoList
                    title={todoListTitle}
                    todos={todos}
                    className="mt-6"
                  />
                )}
              </div>
            );
          } else if (group.type === "assistant:clarification") {
            const message = group.messages[0];
            if (message && hasContent(message)) {
              return (
                <div key={group.id} className="w-full">
                  <MarkdownContent
                    content={extractContentFromMessage(message)}
                    isLoading={thread.isLoading}
                    rehypePlugins={rehypePlugins}
                  />
                  {renderTokenUsage({
                    messages: group.messages,
                    turnUsageMessages,
                  })}
                </div>
              );
            }
            return null;
          } else if (group.type === "assistant:present-files") {
            if (shouldDeferPresentFiles) {
              return null;
            }
            const files: string[] = [];
            for (const message of group.messages) {
              if (hasPresentFiles(message)) {
                const presentFiles = extractPresentFilesFromMessage(message);
                files.push(...presentFiles);
              }
            }
            return (
              <div className="w-full" key={group.id}>
                {group.messages[0] && hasContent(group.messages[0]) && (
                  <MarkdownContent
                    content={extractContentFromMessage(group.messages[0])}
                    isLoading={thread.isLoading}
                    rehypePlugins={rehypePlugins}
                    className="mb-4"
                  />
                )}
                <ArtifactFileList files={files} threadId={threadId} />
                {renderTokenUsage({
                  messages: group.messages,
                  turnUsageMessages,
                })}
              </div>
            );
          } else if (group.type === "assistant:subagent") {
            const tasks = new Set<Subtask>();
            for (const message of group.messages) {
              if (message.type === "ai") {
                for (const toolCall of message.tool_calls ?? []) {
                  if (toolCall.name === "task") {
                    const task: Subtask = {
                      id: toolCall.id!,
                      subagent_type: toolCall.args.subagent_type,
                      description: toolCall.args.description,
                      prompt: toolCall.args.prompt,
                      status: "in_progress",
                    };
                    updateSubtask(task);
                    tasks.add(task);
                  }
                }
              } else if (message.type === "tool") {
                const taskId = message.tool_call_id;
                if (taskId) {
                  const result = extractTextFromMessage(message);
                  if (result.startsWith("Task Succeeded. Result:")) {
                    updateSubtask({
                      id: taskId,
                      status: "completed",
                      result: result
                        .split("Task Succeeded. Result:")[1]
                        ?.trim(),
                    });
                  } else if (result.startsWith("Task failed.")) {
                    updateSubtask({
                      id: taskId,
                      status: "failed",
                      error: result.split("Task failed.")[1]?.trim(),
                    });
                  } else if (result.startsWith("Task timed out")) {
                    updateSubtask({
                      id: taskId,
                      status: "failed",
                      error: result,
                    });
                  } else {
                    updateSubtask({
                      id: taskId,
                      status: "in_progress",
                    });
                  }
                }
              }
            }

            const results: React.ReactNode[] = [];
            const subagentDebugMessageIds: string[] = [];
            if (tasks.size > 0) {
              results.push(
                <div
                  key="subtask-count"
                  className="text-muted-foreground pt-2 text-sm font-normal"
                >
                  {t.subtasks.executing(tasks.size)}
                </div>,
              );
            }
            for (const message of group.messages.filter(
              (message) => message.type === "ai",
            )) {
              if (hasReasoning(message)) {
                results.push(
                  <MessageGroup
                    key={"thinking-group-" + message.id}
                    messages={[message]}
                    isLoading={thread.isLoading}
                    tokenDebugSteps={tokenDebugSteps.filter(
                      (step) => step.messageId === message.id,
                    )}
                    showTokenDebugSummaries={
                      tokenUsageInlineMode === "step_debug"
                    }
                  />,
                );
              } else if (message.id) {
                subagentDebugMessageIds.push(message.id);
              }
              const taskIds = message.tool_calls
                ?.filter((toolCall) => toolCall.name === "task")
                .map((toolCall) => toolCall.id);
              for (const taskId of taskIds ?? []) {
                results.push(
                  <SubtaskCard
                    key={"task-group-" + taskId}
                    taskId={taskId!}
                    isLoading={thread.isLoading}
                  />,
                );
              }
            }
            return (
              <div
                key={"subtask-group-" + group.id}
                className="relative z-1 flex flex-col gap-2"
              >
                {results}
                {renderTokenUsage({
                  messages: group.messages,
                  turnUsageMessages,
                  debugMessageIds: subagentDebugMessageIds,
                })}
              </div>
            );
          }
          return (
            <div key={"group-" + group.id} className="w-full">
              <MessageGroup
                messages={group.messages}
                isLoading={thread.isLoading}
                tokenDebugSteps={tokenDebugSteps.filter((step) =>
                  group.messages.some(
                    (message) => message.id === step.messageId,
                  ),
                )}
                showTokenDebugSummaries={tokenUsageInlineMode === "step_debug"}
              />
              {renderTokenUsage({
                messages: group.messages,
                turnUsageMessages,
                inlineDebug: false,
              })}
            </div>
          );
        })}
        {thread.isLoading && <StreamingIndicator className="my-4" />}
        <div style={{ height: `${paddingBottom}px` }} />
      </ConversationContent>
    </Conversation>
  );
}
