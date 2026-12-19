"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Check, Flag, Plus } from "lucide-react";
import TaskCard from "./TaskCard/TaskCard";

export const BOARD_COLUMNS = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
];

const getTaskStatus = (task) => {
  if (task?.isComplete === true || task?.status === "done") return "done";
  if (task?.status === "in_progress") return "in_progress";
  return "todo";
};

const formatShortDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
};

const PRIORITY_BADGE = {
  high: "bg-[var(--tf-danger-soft)] text-[var(--tf-danger-ink)]",
  medium: "bg-[var(--tf-warn-soft)] text-[var(--tf-warn-ink)]",
  low: "bg-[var(--tf-primary-soft)] text-[var(--tf-primary-soft-ink)]",
};

const KanbanBoard = ({
  tasks = [],
  members = [],
  viewMode = "board",
  showCovers = true,
  onStatusChange,
  onCompleteChange,
  onUpdateTask,
  onOpenNewTask,
}) => {
  const [draggingTaskId, setDraggingTaskId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);

  const groupedTasks = useMemo(() => {
    const groups = { todo: [], in_progress: [], done: [] };
    for (const task of tasks) {
      groups[getTaskStatus(task)].push(task);
    }
    return groups;
  }, [tasks]);

  const handleDragStart = (event, taskId) => {
    setDraggingTaskId(taskId);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", taskId);
  };

  const handleDragEnd = () => {
    setDraggingTaskId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (event, columnId) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverColumn !== columnId) {
      setDragOverColumn(columnId);
    }
  };

  const handleDragLeave = (event, columnId) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      if (dragOverColumn === columnId) {
        setDragOverColumn(null);
      }
    }
  };

  const handleDrop = async (event, targetColumnId) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData("text/plain") || draggingTaskId;
    setDraggingTaskId(null);
    setDragOverColumn(null);

    if (!taskId) return;
    const task = tasks.find((item) => String(item._id) === String(taskId));
    if (!task) return;

    if (getTaskStatus(task) === targetColumnId) return;

    if (onStatusChange) {
      await onStatusChange(taskId, targetColumnId);
    } else if (onUpdateTask) {
      await onUpdateTask(taskId, { status: targetColumnId });
    }
  };

  const renderColumnIndicator = (columnId) => {
    if (columnId === "in_progress") {
      return (
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full bg-[var(--tf-primary)]"
        />
      );
    }
    if (columnId === "done") {
      return (
        <span
          aria-hidden="true"
          className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
        >
          <Check size={10} strokeWidth={3} />
        </span>
      );
    }
    return (
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 rounded-full bg-[var(--tf-outline)]"
      />
    );
  };

  if (viewMode === "list" || viewMode === "timeline") {
    return (
      <div className="space-y-4">
        {BOARD_COLUMNS.map((column) => {
          const columnTasks = groupedTasks[column.id];
          return (
            <section
              key={column.id}
              aria-label={`${column.label} tasks`}
              className="overflow-hidden rounded-xl border border-[var(--tf-border)] bg-[var(--tf-surface)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--tf-border)] px-4 py-3">
                <div className="flex items-center gap-2">
                  {renderColumnIndicator(column.id)}
                  <h2 className="text-[14px] font-semibold text-[var(--tf-ink)]">
                    {column.label}
                  </h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      column.id === "in_progress"
                        ? "bg-[var(--tf-primary-soft)] text-[var(--tf-primary-soft-ink)]"
                        : "border border-[var(--tf-border)] bg-[var(--tf-bg)] text-[var(--tf-ink-soft)]"
                    }`}
                  >
                    {columnTasks.length}
                  </span>
                </div>
                {onOpenNewTask && (
                  <button
                    type="button"
                    onClick={() => onOpenNewTask(column.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-bg)] hover:text-[var(--tf-ink)]"
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add Task
                  </button>
                )}
              </div>

              {columnTasks.length === 0 ? (
                <p
                  role="status"
                  className="px-4 py-6 text-center text-xs text-[var(--tf-outline)]"
                >
                  No tasks in {column.label.toLowerCase()}.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--tf-border)]/70">
                  {columnTasks.map((task) => {
                    const priorityKey = task.priority?.toLowerCase() || "medium";
                    const statusKey = getTaskStatus(task);
                    const assignee = members.find(
                      (member) =>
                        String(member.userId || member.user?._id || "") ===
                        String(task.assigneeId || ""),
                    );
                    const assigneeName =
                      assignee?.user?.name ||
                      assignee?.user?.email ||
                      assignee?.name ||
                      "Unassigned";

                    return (
                      <li
                        key={task._id}
                        className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-[var(--tf-bg)] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`truncate text-[13px] font-semibold ${
                                statusKey === "done"
                                  ? "text-[var(--tf-ink-soft)] line-through"
                                  : "text-[var(--tf-ink)]"
                              }`}
                            >
                              {task.title || "Untitled Task"}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                                PRIORITY_BADGE[priorityKey] ||
                                PRIORITY_BADGE.medium
                              }`}
                            >
                              <Flag size={10} aria-hidden="true" />
                              {priorityKey}
                            </span>
                          </div>
                          {task.description && (
                            <p className="mt-0.5 truncate text-[12px] text-[var(--tf-ink-soft)]">
                              {task.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--tf-ink-soft)]">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar size={13} aria-hidden="true" />
                            {formatShortDate(task.dueDate)}
                          </span>
                          <span className="max-w-28 truncate font-medium">
                            {assigneeName}
                          </span>
                          <select
                            aria-label={`Change status for ${task.title || "task"}`}
                            value={statusKey}
                            onChange={(event) => {
                              const nextStatus = event.target.value;
                              if (onStatusChange) {
                                onStatusChange(task._id, nextStatus);
                              } else if (onUpdateTask) {
                                onUpdateTask(task._id, { status: nextStatus });
                              }
                            }}
                            className="rounded-lg border border-[var(--tf-border)] bg-[var(--tf-surface)] px-2 py-1 text-[12px] font-medium text-[var(--tf-ink)] focus:border-[var(--tf-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--tf-primary)]/30"
                          >
                            <option value="todo">To Do</option>
                            <option value="in_progress">In Progress</option>
                            <option value="done">Done</option>
                          </select>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
      {BOARD_COLUMNS.map((column) => {
        const columnTasks = groupedTasks[column.id];
        const isOver = dragOverColumn === column.id;
        const isInProgress = column.id === "in_progress";

        return (
          <section
            key={column.id}
            data-testid={`kanban-column-${column.id}`}
            aria-label={`${column.label} column`}
            onDragOver={(event) => handleDragOver(event, column.id)}
            onDragLeave={(event) => handleDragLeave(event, column.id)}
            onDrop={(event) => handleDrop(event, column.id)}
            className={`flex flex-col gap-3 rounded-xl border p-3.5 transition-colors ${
              isOver
                ? "border-dashed border-[var(--tf-primary)] bg-[var(--tf-primary-soft)]/35"
                : "border-[var(--tf-border)]/80 bg-[var(--tf-surface-muted)]/60"
            }`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                {renderColumnIndicator(column.id)}
                <h2 className="text-[14px] font-semibold text-[var(--tf-ink)]">
                  {column.label}
                </h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    isInProgress
                      ? "bg-[var(--tf-primary-soft)] text-[var(--tf-primary-soft-ink)]"
                      : "border border-[var(--tf-border)] bg-[var(--tf-surface)] text-[var(--tf-ink-soft)]"
                  }`}
                >
                  {columnTasks.length}
                </span>
              </div>

              {onOpenNewTask && (
                <button
                  type="button"
                  aria-label={`Add task to ${column.label}`}
                  onClick={() => onOpenNewTask(column.id)}
                  className="rounded-md p-1 text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-surface)] hover:text-[var(--tf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tf-primary)]"
                >
                  <Plus size={17} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Cards Stack */}
            <div className="flex flex-col gap-2.5">
              {columnTasks.map((task) => (
                <TaskCard
                  key={task._id}
                  job={task}
                  members={members}
                  variant="kanban"
                  showCovers={showCovers}
                  draggable
                  isDragging={String(draggingTaskId) === String(task._id)}
                  onDragStart={(event) => handleDragStart(event, task._id)}
                  onDragEnd={handleDragEnd}
                  onCompleteChange={onCompleteChange}
                  onUpdateTask={onUpdateTask}
                />
              ))}

              {isOver && (
                <div className="flex h-20 items-center justify-center rounded-lg border-2 border-dashed border-[var(--tf-primary)]/60 bg-[var(--tf-surface)]/80 text-xs font-medium text-[var(--tf-primary)]">
                  Drop here to move to {column.label}
                </div>
              )}

              {columnTasks.length === 0 && !isOver && (
                <div
                  role="status"
                  className="rounded-lg border border-dashed border-[var(--tf-border)] bg-[var(--tf-surface)]/60 px-4 py-8 text-center"
                >
                  <p className="text-xs font-medium text-[var(--tf-outline)]">
                    No tasks in {column.label.toLowerCase()}
                  </p>
                </div>
              )}
            </div>

            {/* Bottom Add Task Button */}
            {onOpenNewTask && (
              <button
                type="button"
                onClick={() => onOpenNewTask(column.id)}
                className="mt-1 flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-surface)] hover:text-[var(--tf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tf-primary)]"
              >
                <Plus size={16} aria-hidden="true" />
                Add Task
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default KanbanBoard;
