import {
  CheckCircle2Icon,
  ChevronRightIcon,
  ChevronUpIcon,
  FileTextIcon,
  Loader2Icon,
} from "lucide-react";
import { useState } from "react";

import type { Todo } from "@/core/todos";
import { cn } from "@/lib/utils";

export function TodoList({
  className,
  todos,
  title = "任务步骤",
  collapsed: controlledCollapsed,
  hidden = false,
  onToggle,
}: {
  className?: string;
  todos: Todo[];
  title?: string;
  collapsed?: boolean;
  hidden?: boolean;
  onToggle?: () => void;
}) {
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [expandedStepKey, setExpandedStepKey] = useState<string | null>(null);
  const isControlled = controlledCollapsed !== undefined;
  const collapsed = isControlled ? controlledCollapsed : internalCollapsed;

  const handleToggle = () => {
    if (isControlled) {
      onToggle?.();
    } else {
      setInternalCollapsed((prev) => !prev);
    }
  };

  const activeIndex = todos.findIndex((todo) => todo.status === "in_progress");
  const completedCount = todos.filter(
    (todo) => todo.status === "completed",
  ).length;
  const currentIndex =
    activeIndex >= 0
      ? activeIndex + 1
      : Math.min(completedCount + 1, todos.length);

  return (
    <div
      className={cn(
        "bg-muted/60 border-border flex h-fit w-full flex-col overflow-hidden rounded-xl border transition-all duration-200 ease-out",
        hidden ? "pointer-events-none opacity-0" : "",
        className,
      )}
    >
      <header
        className={cn(
          "flex min-h-14 shrink-0 cursor-pointer items-center justify-between px-5 text-sm transition-all duration-300 ease-out",
        )}
        onClick={handleToggle}
      >
        <div className="flex min-w-0 items-center gap-3">
          <FileTextIcon className="size-5 shrink-0" />
          <div className="flex min-w-0 items-baseline gap-2">
            <div className="truncate text-base font-semibold">{title}</div>
            {todos.length > 0 && (
              <div className="text-muted-foreground shrink-0 text-sm">
                ({Math.min(currentIndex, todos.length)}/{todos.length})
              </div>
            )}
          </div>
        </div>
        <div>
          <ChevronUpIcon
            className={cn(
              "text-muted-foreground size-4 transition-transform duration-300 ease-out",
              collapsed ? "" : "rotate-180",
            )}
          />
        </div>
      </header>
      <main
        className={cn(
          "grid transition-all duration-300 ease-out",
          collapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <ol className="flex flex-col gap-2 px-5 pb-5">
            {todos.map((todo, index) => (
              <TodoStepItem
                key={index + (todo.content ?? "")}
                index={index}
                todo={todo}
                expanded={expandedStepKey === stepKey(todo, index)}
                onToggle={() => {
                  const key = stepKey(todo, index);
                  setExpandedStepKey((currentKey) =>
                    currentKey === key ? null : key,
                  );
                }}
              />
            ))}
          </ol>
        </div>
      </main>
    </div>
  );
}

function stepKey(todo: Todo, index: number) {
  return `${index}:${todo.content ?? ""}`;
}

function TodoStepItem({
  index,
  todo,
  expanded,
  onToggle,
}: {
  index: number;
  todo: Todo;
  expanded: boolean;
  onToggle: () => void;
}) {
  const isCompleted = todo.status === "completed";
  const isActive = todo.status === "in_progress";

  return (
    <li
      className={cn(
        "grid cursor-pointer grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-3 transition-colors",
        isActive && "bg-muted",
        isCompleted && "bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-50",
      )}
      aria-expanded={expanded}
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onToggle();
        }
      }}
    >
      <div className="flex justify-center">
        {isCompleted ? (
          <CheckCircle2Icon className="size-5 text-emerald-600" />
        ) : isActive ? (
          <Loader2Icon className="text-foreground size-5 animate-spin" />
        ) : (
          <div className="text-muted-foreground flex size-5 items-center justify-center text-sm">
            {index + 1}
          </div>
        )}
      </div>
      <div className="min-w-0">
        <div
          className={cn(
            "truncate text-sm font-semibold",
            !isActive && !isCompleted && "text-muted-foreground",
          )}
        >
          {todo.content}
        </div>
        <div className="text-muted-foreground mt-0.5 text-xs">
          {isCompleted ? "已完成" : isActive ? "正在处理" : "等待处理"}
        </div>
        <div
          className={cn(
            "grid transition-all duration-200",
            expanded ? "grid-rows-[1fr] pt-2" : "grid-rows-[0fr]",
          )}
        >
          <div className="text-muted-foreground min-h-0 overflow-hidden text-xs leading-5">
            {isCompleted
              ? "该步骤已处理完成。"
              : isActive
                ? "该步骤正在执行中。"
                : "该步骤将在前置步骤完成后开始。"}
          </div>
        </div>
      </div>
      <ChevronRightIcon
        className={cn(
          "text-muted-foreground size-4 transition-transform",
          expanded && "rotate-90",
        )}
      />
    </li>
  );
}
