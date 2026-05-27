"use client";

import type { Message } from "@langchain/langgraph-sdk";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { type PromptInputMessage } from "@/components/ai-elements/prompt-input";
import { ArtifactTrigger } from "@/components/workspace/artifacts";
import {
  ChatBox,
  useSpecificChatMode,
  useThreadChat,
} from "@/components/workspace/chats";
import { ExportTrigger } from "@/components/workspace/export-trigger";
import { InputBox } from "@/components/workspace/input-box";
import {
  MessageList,
  MESSAGE_LIST_DEFAULT_PADDING_BOTTOM,
} from "@/components/workspace/messages";
import { ThreadContext } from "@/components/workspace/messages/context";
import { ThreadTitle } from "@/components/workspace/thread-title";
import { TokenUsageIndicator } from "@/components/workspace/token-usage-indicator";
import { Welcome } from "@/components/workspace/welcome";
import { useI18n } from "@/core/i18n/hooks";
import { useModels } from "@/core/models/hooks";
import { useNotification } from "@/core/notification/hooks";
import {
  buildStoryVideoConfirmedVisibleContent,
  buildStoryVideoProgressTodos,
  buildTeachingDesignConfirmedVisibleContent,
  buildTeachingDesignProgressTodos,
  getScenarioForMessage,
  replaceStoryVideoFormMessage,
  replaceTeachingDesignFormMessage,
} from "@/core/scenarios";
import { useLocalSettings, useThreadSettings } from "@/core/settings";
import { useThreadStream, useThreadTokenUsage } from "@/core/threads/hooks";
import { threadTokenUsageToTokenUsage } from "@/core/threads/token-usage";
import { textOfMessage } from "@/core/threads/utils";
import { env } from "@/env";
import { cn } from "@/lib/utils";

const EMPTY_LOCAL_MESSAGES: Message[] = [];
const EMPTY_TEACHING_DESIGN_TODOS: ReturnType<
  typeof buildTeachingDesignProgressTodos
> = [];
const EMPTY_STORY_VIDEO_TODOS: ReturnType<
  typeof buildStoryVideoProgressTodos
> = [];

export default function ChatPage() {
  const { t } = useI18n();
  const { threadId, setThreadId, isNewThread, setIsNewThread, isMock } =
    useThreadChat();
  // `isNewThread` tracks whether the backend has the thread yet — gates the
  // SDK's history fetch (see issue #2746).  `isWelcomeMode` is the visual
  // welcome layout (centered input, hero, quick actions); we flip it to false
  // the moment the user submits so the UI animates immediately, even though
  // `isNewThread` stays true until the backend actually creates the thread.
  const [isWelcomeMode, setIsWelcomeMode] = useState(isNewThread);
  const [welcomeHint, setWelcomeHint] = useState(t.welcome.digitalHumanHint);
  const [localTeachingDesignState, setLocalTeachingDesignState] = useState<{
    threadId: string;
    baseMessageCount: number;
    messages: Message[];
    todos: ReturnType<typeof buildTeachingDesignProgressTodos>;
  } | null>(null);
  const [localStoryVideoState, setLocalStoryVideoState] = useState<{
    threadId: string;
    baseMessageCount: number;
    messages: Message[];
    todos: ReturnType<typeof buildStoryVideoProgressTodos>;
  } | null>(null);
  const [settings, setSettings] = useThreadSettings(threadId);
  const [localSettings, setLocalSettings] = useLocalSettings();
  const { tokenUsageEnabled } = useModels();
  const threadTokenUsage = useThreadTokenUsage(
    isNewThread || isMock ? undefined : threadId,
    { enabled: tokenUsageEnabled && !isMock },
  );
  const backendTokenUsage = threadTokenUsageToTokenUsage(threadTokenUsage.data);
  const mountedRef = useRef(false);
  useSpecificChatMode();

  useEffect(() => {
    mountedRef.current = true;
  }, []);

  // Keep welcome layout in sync when navigating between threads (sidebar
  // clicks, "new chat" button).  Submitting in /chats/new flips the layout
  // via onSend below — `isNewThread` stays true until onStart, so this effect
  // is harmless during the submit transition.
  useEffect(() => {
    setIsWelcomeMode(isNewThread);
  }, [isNewThread]);

  useEffect(() => {
    if (isWelcomeMode) {
      setWelcomeHint(t.welcome.digitalHumanHint);
    }
  }, [isWelcomeMode, t.welcome.digitalHumanHint]);

  useEffect(() => {
    setLocalTeachingDesignState((state) =>
      state?.threadId === threadId ? state : null,
    );
    setLocalStoryVideoState((state) =>
      state?.threadId === threadId ? state : null,
    );
  }, [threadId]);

  const { showNotification } = useNotification();

  const {
    thread,
    pendingUsageMessages,
    sendMessage,
    isUploading,
    isHistoryLoading,
    hasMoreHistory,
    loadMoreHistory,
  } = useThreadStream({
    threadId: isNewThread ? undefined : threadId,
    context: settings.context,
    isMock,
    // onSend only animates the UI; do NOT flip `isNewThread` here — the
    // LangGraph SDK eagerly fetches /history the moment it receives a
    // thread id and assumes the thread exists on the backend (issue #2746).
    onSend: () => {
      setIsWelcomeMode(false);
    },
    onStart: (createdThreadId) => {
      setLocalTeachingDesignState((state) =>
        state?.threadId === threadId
          ? { ...state, threadId: createdThreadId }
          : state,
      );
      setLocalStoryVideoState((state) =>
        state?.threadId === threadId
          ? { ...state, threadId: createdThreadId }
          : state,
      );
      setThreadId(createdThreadId);
      setIsNewThread(false);
      // ! Important: Never use next.js router for navigation in this case, otherwise it will cause the thread to re-mount and lose all states. Use native history API instead.
      history.replaceState(null, "", `/workspace/chats/${createdThreadId}`);
    },
    onFinish: (state) => {
      setLocalTeachingDesignState((localState) =>
        localState?.threadId === threadId
          ? {
              ...localState,
              todos: buildTeachingDesignProgressTodos("completed"),
            }
          : localState,
      );
      setLocalStoryVideoState((localState) =>
        localState?.threadId === threadId
          ? {
              ...localState,
              todos: buildStoryVideoProgressTodos("completed"),
            }
          : localState,
      );
      if (document.hidden || !document.hasFocus()) {
        let body = "Conversation finished";
        const lastMessage = state.messages.at(-1);
        if (lastMessage) {
          const textContent = textOfMessage(lastMessage);
          if (textContent) {
            body =
              textContent.length > 200
                ? textContent.substring(0, 200) + "..."
                : textContent;
          }
        }
        showNotification(state.title, { body });
      }
    },
  });

  useEffect(() => {
    if (thread.error) {
      setLocalTeachingDesignState((state) =>
        state?.threadId === threadId ? { ...state, todos: [] } : state,
      );
      setLocalStoryVideoState((state) =>
        state?.threadId === threadId ? { ...state, todos: [] } : state,
      );
    }
  }, [thread.error, threadId]);

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      const text = message.text.trim();
      const scenario = getScenarioForMessage(text);
      if (message.files.length === 0 && scenario?.id === "teaching-design") {
        const timestamp = Date.now();
        setIsWelcomeMode(false);
        setLocalStoryVideoState(null);
        setLocalTeachingDesignState({
          threadId,
          baseMessageCount: thread.messages.length,
          messages: [
            {
              type: "human",
              id: `local-teaching-design-human-${timestamp}`,
              content: text,
            },
            {
              type: "ai",
              id: `local-teaching-design-ai-${timestamp}`,
              content: `${scenario.confirmationMessage}\n\n${scenario.formMarker}`,
              additional_kwargs: {
                teaching_design_initial_request: text,
              },
            },
          ],
          todos: [],
        });
        return;
      }
      if (message.files.length === 0 && scenario?.id === "story-video") {
        const timestamp = Date.now();
        setIsWelcomeMode(false);
        setLocalTeachingDesignState(null);
        setLocalStoryVideoState({
          threadId,
          baseMessageCount: thread.messages.length,
          messages: [
            {
              type: "human",
              id: `local-story-video-human-${timestamp}`,
              content: text,
            },
            {
              type: "ai",
              id: `local-story-video-ai-${timestamp}`,
              content: `${scenario.confirmationMessage}\n\n${scenario.formMarker}`,
              additional_kwargs: {
                story_video_initial_request: text,
              },
            },
          ],
          todos: [],
        });
        return;
      }
      setLocalTeachingDesignState(null);
      setLocalStoryVideoState(null);
      const sendPromise = sendMessage(threadId, message);
      if (message.files.length > 0) {
        return sendPromise;
      }
      void sendPromise;
    },
    [sendMessage, thread.messages.length, threadId],
  );
  const handleTeachingDesignConfirm = useCallback(
    (prompt: string, initialRequest = "教学设计") => {
      const timestamp = Date.now();
      const confirmedContent =
        buildTeachingDesignConfirmedVisibleContent(prompt);
      const createConfirmedLocalState = () => {
        const normalizedInitialRequest = initialRequest.trim();
        const shouldKeepInitialRequest =
          normalizedInitialRequest.length > 0 &&
          normalizedInitialRequest !== "教学设计";
        return {
          threadId,
          baseMessageCount: thread.messages.length,
          messages: [
            ...(shouldKeepInitialRequest
              ? [
                  {
                    type: "human" as const,
                    id: `local-teaching-design-human-${timestamp}`,
                    content: normalizedInitialRequest,
                  },
                ]
              : []),
            {
              type: "human" as const,
              id: `local-teaching-design-ai-confirmed-${timestamp}`,
              content: confirmedContent,
            },
          ],
          todos: buildTeachingDesignProgressTodos("running"),
        };
      };
      setIsWelcomeMode(false);
      setLocalStoryVideoState(null);
      setLocalTeachingDesignState((state) => {
        if (state?.threadId === threadId) {
          const messages = replaceTeachingDesignFormMessage(
            state.messages,
            confirmedContent,
          );
          if (messages === state.messages) {
            return createConfirmedLocalState();
          }
          return {
            ...state,
            messages,
            todos: buildTeachingDesignProgressTodos("running"),
          };
        }

        return createConfirmedLocalState();
      });
      const sendPromise = sendMessage(
        threadId,
        { text: prompt, files: [] },
        undefined,
        { additionalKwargs: { hide_from_ui: true } },
      );
      void sendPromise;
    },
    [sendMessage, thread.messages.length, threadId],
  );
  const handleStoryVideoConfirm = useCallback(
    (prompt: string, initialRequest = "故事视频") => {
      const timestamp = Date.now();
      const confirmedContent = buildStoryVideoConfirmedVisibleContent(prompt);
      const createConfirmedLocalState = () => {
        const normalizedInitialRequest = initialRequest.trim();
        const shouldKeepInitialRequest =
          normalizedInitialRequest.length > 0 &&
          normalizedInitialRequest !== "故事视频";
        return {
          threadId,
          baseMessageCount: thread.messages.length,
          messages: [
            ...(shouldKeepInitialRequest
              ? [
                  {
                    type: "human" as const,
                    id: `local-story-video-human-${timestamp}`,
                    content: normalizedInitialRequest,
                  },
                ]
              : []),
            {
              type: "human" as const,
              id: `local-story-video-ai-confirmed-${timestamp}`,
              content: confirmedContent,
            },
          ],
          todos: buildStoryVideoProgressTodos("running"),
        };
      };
      setIsWelcomeMode(false);
      setLocalTeachingDesignState(null);
      setLocalStoryVideoState((state) => {
        if (state?.threadId === threadId) {
          const messages = replaceStoryVideoFormMessage(
            state.messages,
            confirmedContent,
          );
          if (messages === state.messages) {
            return createConfirmedLocalState();
          }
          return {
            ...state,
            messages,
            todos: buildStoryVideoProgressTodos("running"),
          };
        }

        return createConfirmedLocalState();
      });
      const sendPromise = sendMessage(
        threadId,
        { text: prompt, files: [] },
        undefined,
        { additionalKwargs: { hide_from_ui: true } },
      );
      void sendPromise;
    },
    [sendMessage, thread.messages.length, threadId],
  );
  const handleStop = useCallback(async () => {
    setLocalTeachingDesignState((state) =>
      state?.threadId === threadId ? null : state,
    );
    setLocalStoryVideoState((state) =>
      state?.threadId === threadId ? null : state,
    );
    await thread.stop();
  }, [thread, threadId]);

  const tokenUsageInlineMode = tokenUsageEnabled
    ? localSettings.tokenUsage.inlineMode
    : "off";
  const backendTodos = thread.values.todos ?? [];
  const localTeachingDesignMessages =
    localTeachingDesignState?.threadId === threadId
      ? localTeachingDesignState.messages
      : EMPTY_LOCAL_MESSAGES;
  const localTeachingDesignTodos =
    localTeachingDesignState?.threadId === threadId
      ? localTeachingDesignState.todos
      : EMPTY_TEACHING_DESIGN_TODOS;
  const localStoryVideoMessages =
    localStoryVideoState?.threadId === threadId
      ? localStoryVideoState.messages
      : EMPTY_LOCAL_MESSAGES;
  const localStoryVideoTodos =
    localStoryVideoState?.threadId === threadId
      ? localStoryVideoState.todos
      : EMPTY_STORY_VIDEO_TODOS;
  const visibleTodos =
    backendTodos.length > 0
      ? backendTodos
      : localTeachingDesignTodos.length > 0
        ? localTeachingDesignTodos
        : localStoryVideoTodos;
  const displayThread = useMemo(() => {
    const localState = localTeachingDesignState ?? localStoryVideoState;
    const localMessages =
      localTeachingDesignMessages.length > 0
        ? localTeachingDesignMessages
        : localStoryVideoMessages;
    if (!localState || localMessages.length === 0) {
      return thread;
    }
    const insertAt = Math.min(localState.baseMessageCount, thread.messages.length);
    return {
      ...thread,
      messages: [
        ...thread.messages.slice(0, insertAt),
        ...localMessages,
        ...thread.messages.slice(insertAt),
      ],
    } as typeof thread;
  }, [
    localStoryVideoMessages,
    localStoryVideoState,
    localTeachingDesignMessages,
    localTeachingDesignState,
    thread,
  ]);

  return (
    <ThreadContext.Provider value={{ thread, isMock }}>
      <ChatBox threadId={threadId}>
        <div className="relative flex size-full min-h-0 justify-between">
          <header
            className={cn(
              "absolute top-0 right-0 left-0 z-30 flex h-12 shrink-0 items-center px-4",
              isWelcomeMode
                ? "bg-background/0 backdrop-blur-none"
                : "bg-background/80 shadow-xs backdrop-blur",
            )}
          >
            <div className="flex w-full items-center text-sm font-medium">
              <ThreadTitle threadId={threadId} thread={thread} />
            </div>
            <div className="flex items-center gap-2">
              <TokenUsageIndicator
                threadId={isNewThread ? undefined : threadId}
                backendUsage={backendTokenUsage}
                enabled={tokenUsageEnabled}
                messages={thread.messages}
                pendingMessages={pendingUsageMessages}
                preferences={localSettings.tokenUsage}
                onPreferencesChange={(preferences) =>
                  setLocalSettings("tokenUsage", preferences)
                }
              />
              <ExportTrigger threadId={threadId} />
              <ArtifactTrigger />
            </div>
          </header>
          <main className="flex min-h-0 max-w-full grow flex-col">
            <div className="flex min-h-0 flex-1 justify-center">
              <MessageList
                className={cn("size-full", !isWelcomeMode && "pt-10")}
                threadId={threadId}
                thread={displayThread}
                paddingBottom={MESSAGE_LIST_DEFAULT_PADDING_BOTTOM}
                hasMoreHistory={hasMoreHistory}
                loadMoreHistory={loadMoreHistory}
                isHistoryLoading={isHistoryLoading}
                tokenUsageInlineMode={tokenUsageInlineMode}
                todos={visibleTodos}
                onStoryVideoConfirm={handleStoryVideoConfirm}
                onTeachingDesignConfirm={handleTeachingDesignConfirm}
              />
            </div>
            <div
              className={cn(
                "right-0 bottom-0 left-0 z-30 flex justify-center px-4",
                isWelcomeMode ? "absolute" : "relative shrink-0 pb-4",
              )}
            >
              <div
                className={cn(
                  "relative w-full",
                  isWelcomeMode && "-translate-y-[calc(50vh-190px)]",
                  isWelcomeMode
                    ? "max-w-(--container-width-md)"
                    : "max-w-(--container-width-md)",
                )}
              >
                {mountedRef.current ? (
                  <InputBox
                    className={cn(
                      "bg-background/5 w-full",
                      isWelcomeMode && "-translate-y-4",
                    )}
                    isWelcomeMode={isWelcomeMode}
                    autoFocus={isWelcomeMode}
                    status={
                      thread.error
                        ? "error"
                        : thread.isLoading
                          ? "streaming"
                          : "ready"
                    }
                    context={settings.context}
                    extraHeader={
                      isWelcomeMode && (
                        <Welcome
                          hint={welcomeHint}
                          mode={settings.context.mode}
                        />
                      )
                    }
                    disabled={
                      env.NEXT_PUBLIC_STATIC_WEBSITE_ONLY === "true" ||
                      isUploading
                    }
                    onContextChange={(context) =>
                      setSettings("context", context)
                    }
                    onSuggestionPreviewChange={setWelcomeHint}
                    onStoryVideoConfirm={handleStoryVideoConfirm}
                    onTeachingDesignConfirm={handleTeachingDesignConfirm}
                    onSubmit={handleSubmit}
                    onStop={handleStop}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className={cn(
                      "bg-background/5 h-32 w-full rounded-2xl",
                      isWelcomeMode && "-translate-y-4",
                    )}
                  />
                )}
                {env.NEXT_PUBLIC_STATIC_WEBSITE_ONLY === "true" && (
                  <div className="text-muted-foreground/67 w-full translate-y-12 text-center text-xs">
                    {t.common.notAvailableInDemoMode}
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      </ChatBox>
    </ThreadContext.Provider>
  );
}
