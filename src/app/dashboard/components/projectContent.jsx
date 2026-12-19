"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { Button, Modal } from "@heroui/react";
import {
  ArrowUpDown,
  CalendarDays,
  CheckCircle2,
  Edit3,
  Filter,
  Kanban,
  LayoutList,
  Plus,
  Users,
} from "lucide-react";
import KanbanBoard from "./KanbanBoard";
import ProjectCard from "./projectCard/ProjectCard";
import DashboardStats from "./DashboardStats";
import DashboardSidebar from "./DashboardSidebar";
import Calander from "./Calander";
import TeamMembers from "./TeamMembers";

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const SORT_LABELS = {
  priority: "Priority",
  dueDate: "Due Date",
  title: "Title",
  order: "Manual",
};

const AVATAR_TONES = [
  "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
];

const TaskContent = ({
  session,
  projects = [],
  activeProjectId,
  onProjectChange,
  onCreateProject,
  onProjectComplete,
  tasks = [],
  onCompleteChange,
  onStatusChange,
  onUpdateTask,
  members = [],
  activeView = "board",
  onViewChange,
  onOpenNewTask,
  isProjectDialogOpen,
  onProjectDialogOpenChange,
  onToggleTeamPanel,
  searchQuery = "",
  onlyMine = false,
  onToggleOnlyMine,
}) => {
  const [internalProjectModal, setInternalProjectModal] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);

  const [sortBy, setSortBy] = useState("priority");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const projectModalOpen =
    typeof isProjectDialogOpen === "boolean"
      ? isProjectDialogOpen
      : internalProjectModal;
  const setProjectModalOpen =
    onProjectDialogOpenChange || setInternalProjectModal;

  const activeProject = projects.find(
    (project) => String(project._id) === String(activeProjectId),
  );
  const isProjectCompleted = activeProject?.status === "completed";

  const currentUserId = session?.user?._id ? String(session.user._id) : "";
  const acceptedMembers = members.filter(
    (member) => !member.state || member.state === "accepted",
  );

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const list = tasks.filter((task) => {
      if (query) {
        const title = (task.title || "").toLowerCase();
        const desc = (task.description || "").toLowerCase();
        const tagMatch = (task.tags || []).some((tag) =>
          String(tag).toLowerCase().includes(query),
        );
        if (!title.includes(query) && !desc.includes(query) && !tagMatch) {
          return false;
        }
      }

      if (priorityFilter !== "all") {
        if ((task.priority || "medium").toLowerCase() !== priorityFilter) {
          return false;
        }
      }

      if (onlyMine && currentUserId) {
        if (String(task.assigneeId || "") !== currentUserId) {
          return false;
        }
      }

      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "dueDate") {
        const dateA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const dateB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        return dateA - dateB;
      }
      if (sortBy === "priority") {
        const rankA = PRIORITY_RANK[(a.priority || "medium").toLowerCase()] ?? 1;
        const rankB = PRIORITY_RANK[(b.priority || "medium").toLowerCase()] ?? 1;
        return rankA - rankB;
      }
      if (sortBy === "title") {
        return (a.title || "").localeCompare(b.title || "");
      }
      return (a.order ?? 0) - (b.order ?? 0);
    });

    return sorted;
  }, [tasks, searchQuery, priorityFilter, onlyMine, currentUserId, sortBy]);

  const counts = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.isComplete || t.status === "done").length;
    const inProgress = tasks.filter(
      (t) => !t.isComplete && t.status === "in_progress",
    ).length;
    const todo = Math.max(0, total - done - inProgress);
    return { total, todo, inProgress, done };
  }, [tasks]);

  const handleProjectSubmit = async (event) => {
    event.preventDefault();
    if (!projectName.trim() || isCreatingProject) return;

    setIsCreatingProject(true);
    try {
      const created = await onCreateProject({
        name: projectName.trim(),
        description: projectDescription.trim(),
      });
      if (created) {
        setProjectName("");
        setProjectDescription("");
        setProjectModalOpen(false);
      }
    } finally {
      setIsCreatingProject(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      {/* Board Header & Controls matching TaskFlow HTML */}
      <div className="flex flex-col gap-4 border-b border-[var(--tf-border)] bg-[var(--tf-surface)] px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[24px] font-bold tracking-tight text-[var(--tf-ink)]">
                {activeView === "overview"
                  ? "Dashboard Overview"
                  : activeView === "calendar"
                    ? "Calendar"
                    : activeView === "analytics"
                      ? "Analytics"
                      : activeView === "settings"
                        ? "Board Settings"
                        : activeProject?.name ||
                          activeProject?.title ||
                          "Select a Board"}
              </h1>
              {activeProject && activeView === "board" && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isProjectCompleted
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-[var(--tf-primary-soft)]/70 text-[var(--tf-primary-soft-ink)]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isProjectCompleted
                        ? "bg-emerald-500"
                        : "bg-[var(--tf-primary)]"
                    }`}
                    aria-hidden="true"
                  />
                  {isProjectCompleted ? "Completed" : "Active"}
                </span>
              )}
            </div>
            <p className="mt-1 text-[13px] text-[var(--tf-ink-soft)]">
              {activeProject?.description ||
                "Organize deliverables, track progress across columns, and collaborate with your team."}
            </p>
          </div>

          {/* Team Avatars & Board Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {acceptedMembers.length > 0 && (
              <div className="mr-1 flex -space-x-2">
                {acceptedMembers.slice(0, 3).map((member, index) => {
                  const name =
                    member?.user?.name ||
                    member?.user?.email ||
                    member?.name ||
                    "Member";
                  const photo =
                    member?.user?.photoURL || member?.photoURL || null;
                  const initial = name.charAt(0).toUpperCase();
                  return (
                    <div
                      key={member._id || member.userId || index}
                      title={name}
                      className={`flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--tf-surface)] text-[11px] font-semibold ${AVATAR_TONES[index % AVATAR_TONES.length]}`}
                    >
                      {photo ? (
                        <Image
                          width={28}
                          height={28}
                          unoptimized
                          src={photo}
                          alt={name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>{initial}</span>
                      )}
                    </div>
                  );
                })}
                {acceptedMembers.length > 3 && (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--tf-surface)] bg-[var(--tf-bg)] text-[10px] font-semibold text-[var(--tf-ink-soft)]">
                    +{acceptedMembers.length - 3}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setProjectModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tf-border)] bg-[var(--tf-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-bg)] hover:text-[var(--tf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tf-primary)]"
            >
              <Edit3 size={14} aria-hidden="true" />
              New Board
            </button>

            <button
              type="button"
              onClick={() => onToggleTeamPanel?.()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tf-border)] bg-[var(--tf-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-bg)] hover:text-[var(--tf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tf-primary)]"
            >
              <Users size={14} aria-hidden="true" />
              Team
            </button>
          </div>
        </div>

        {/* View Switcher & Filters */}
        {(activeView === "board" ||
          activeView === "list" ||
          activeView === "timeline") && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div
              role="tablist"
              aria-label="Task view modes"
              className="inline-flex items-center rounded-lg border border-[var(--tf-border)] bg-[var(--tf-bg)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeView === "board"}
                onClick={() => onViewChange?.("board")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[12px] transition-colors ${
                  activeView === "board"
                    ? "bg-[var(--tf-surface)] font-semibold text-[var(--tf-ink)] shadow-sm"
                    : "font-medium text-[var(--tf-ink-soft)] hover:text-[var(--tf-ink)]"
                }`}
              >
                <Kanban size={14} aria-hidden="true" />
                myTasks
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === "list"}
                onClick={() => onViewChange?.("list")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[12px] transition-colors ${
                  activeView === "list"
                    ? "bg-[var(--tf-surface)] font-semibold text-[var(--tf-ink)] shadow-sm"
                    : "font-medium text-[var(--tf-ink-soft)] hover:text-[var(--tf-ink)]"
                }`}
              >
                <LayoutList size={14} aria-hidden="true" />
                List
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === "timeline"}
                onClick={() => onViewChange?.("timeline")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[12px] transition-colors ${
                  activeView === "timeline"
                    ? "bg-[var(--tf-surface)] font-semibold text-[var(--tf-ink)] shadow-sm"
                    : "font-medium text-[var(--tf-ink-soft)] hover:text-[var(--tf-ink)]"
                }`}
              >
                <CalendarDays size={14} aria-hidden="true" />
                Timeline
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onlyMine && (
                <button
                  type="button"
                  onClick={() => onToggleOnlyMine?.(false)}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--tf-primary-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--tf-primary-soft-ink)] hover:opacity-80"
                >
                  Assigned to me ×
                </button>
              )}

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-bg)]">
                <Filter size={14} aria-hidden="true" />
                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value)}
                  className="cursor-pointer bg-transparent text-[12px] font-medium text-[var(--tf-ink-soft)] focus:outline-none"
                >
                  <option value="all">Filter</option>
                  <option value="high">High Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="low">Low Priority</option>
                </select>
              </label>

              <label className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-bg)]">
                <ArrowUpDown size={14} aria-hidden="true" />
                <span className="hidden sm:inline">
                  Sort: {SORT_LABELS[sortBy]}
                </span>
                <select
                  aria-label="Sort tasks"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="cursor-pointer bg-transparent text-[12px] font-medium text-[var(--tf-ink-soft)] focus:outline-none sm:absolute sm:inset-0 sm:h-full sm:w-full sm:opacity-0"
                >
                  <option value="priority">Priority</option>
                  <option value="dueDate">Due Date</option>
                  <option value="title">Title</option>
                  <option value="order">Manual</option>
                </select>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Body */}
      <div className="flex-1 p-4 sm:p-6">
        {activeView === "overview" ? (
          <div className="space-y-6">
            <DashboardStats tasks={tasks} />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
              <div className="xl:col-span-3">
                <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--tf-ink)]">
                      Active Boards
                    </h2>
                    <p className="text-xs text-[var(--tf-ink-soft)]">
                      Select a board to open its Kanban workflow.
                    </p>
                  </div>
                  <Button
                    onPress={() => setProjectModalOpen(true)}
                    className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[var(--tf-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--tf-primary-hover)]"
                  >
                    <Plus size={15} />
                    Create Board
                  </Button>
                </div>

                {projects.length === 0 ? (
                  <div
                    role="status"
                    className="rounded-xl border border-dashed border-[var(--tf-border)] bg-[var(--tf-surface)] p-10 text-center"
                  >
                    <p className="text-sm font-semibold text-[var(--tf-ink)]">
                      No boards yet
                    </p>
                    <p className="mt-1 text-xs text-[var(--tf-ink-soft)]">
                      Create your first board to organize tasks into To Do, In
                      Progress, and Done.
                    </p>
                    <Button
                      onPress={() => setProjectModalOpen(true)}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--tf-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tf-primary-hover)]"
                    >
                      <Plus size={15} />
                      Create first board
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {projects.map((project) => (
                      <ProjectCard
                        key={project._id}
                        project={project}
                        isActive={String(project._id) === String(activeProjectId)}
                        onSelect={() => {
                          onProjectChange(String(project._id));
                          onViewChange?.("board");
                        }}
                        onToggleComplete={onProjectComplete}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="xl:col-span-1">
                <DashboardSidebar projects={projects} session={session} />
              </div>
            </div>
          </div>
        ) : activeView === "calendar" ? (
          <div className="mx-auto max-w-4xl">
            <Calander />
          </div>
        ) : activeView === "analytics" ? (
          <div className="space-y-6">
            <DashboardStats tasks={tasks} />
            <div className="rounded-xl border border-[var(--tf-border)] bg-[var(--tf-surface)] p-5">
              <h2 className="mb-4 text-sm font-semibold text-[var(--tf-ink)]">
                Task Distribution
              </h2>
              <div className="space-y-3">
                {[
                  {
                    label: "To Do",
                    value: counts.todo,
                    color: "bg-[var(--tf-outline)]",
                  },
                  {
                    label: "In Progress",
                    value: counts.inProgress,
                    color: "bg-[var(--tf-primary)]",
                  },
                  {
                    label: "Done",
                    value: counts.done,
                    color: "bg-emerald-500",
                  },
                ].map((item) => {
                  const pct =
                    counts.total > 0
                      ? Math.round((item.value / counts.total) * 100)
                      : 0;
                  return (
                    <div key={item.label}>
                      <div className="mb-1 flex justify-between text-xs font-medium text-[var(--tf-ink-soft)]">
                        <span>{item.label}</span>
                        <span className="tabular-nums">
                          {item.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--tf-bg)]">
                        <div
                          className={`h-full rounded-full transition-all ${item.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : activeView === "settings" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--tf-border)] bg-[var(--tf-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--tf-ink)]">
                Active Board Status
              </h2>
              <p className="mt-1 text-xs text-[var(--tf-ink-soft)]">
                {activeProject
                  ? `Manage "${activeProject.name || activeProject.title}"`
                  : "Select or create a board first."}
              </p>
              {activeProject && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onProjectComplete?.(activeProject, !isProjectCompleted)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tf-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--tf-primary-hover)]"
                  >
                    <CheckCircle2 size={14} />
                    {isProjectCompleted
                      ? "Reopen Board"
                      : "Mark Board Completed"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tf-border)] px-3.5 py-2 text-xs font-semibold text-[var(--tf-ink-soft)] hover:bg-[var(--tf-bg)]"
                  >
                    <Plus size={14} />
                    New Board
                  </button>
                </div>
              )}
            </div>

            <TeamMembers projects={projects} session={session} />
          </div>
        ) : !activeProjectId ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--tf-border)] bg-[var(--tf-surface)] p-12 text-center"
          >
            <Kanban size={36} className="mb-3 text-[var(--tf-outline)]" />
            <p className="text-sm font-semibold text-[var(--tf-ink)]">
              Create your first board to start tracking tasks
            </p>
            <p className="mt-1 text-xs text-[var(--tf-ink-soft)]">
              Organize tasks across To Do, In Progress, and Done columns.
            </p>
            <Button
              onPress={() => setProjectModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--tf-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tf-primary-hover)]"
            >
              <Plus size={15} />
              Create Board
            </Button>
          </div>
        ) : (
          <KanbanBoard
            tasks={filteredTasks}
            members={members}
            viewMode={activeView}
            showCovers
            onStatusChange={onStatusChange}
            onCompleteChange={onCompleteChange}
            onUpdateTask={onUpdateTask}
            onOpenNewTask={onOpenNewTask}
          />
        )}
      </div>

      {/* Create Board Modal */}
      <Modal isOpen={projectModalOpen} onOpenChange={setProjectModalOpen}>
        <Modal.Backdrop>
          <Modal.Container size="sm">
            <Modal.Dialog aria-label="Create board">
              <Modal.CloseTrigger />
              <Modal.Header className="border-b border-gray-200 dark:border-gray-700">
                Create New Board
              </Modal.Header>
              <Modal.Body className="p-4">
                <form onSubmit={handleProjectSubmit} className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="project-name"
                      className="text-xs font-medium text-gray-700 dark:text-gray-300"
                    >
                      Board Name
                    </label>
                    <input
                      id="project-name"
                      type="text"
                      required
                      maxLength={100}
                      value={projectName}
                      onChange={(event) => setProjectName(event.target.value)}
                      placeholder="e.g., Product Roadmap"
                      className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="project-description"
                      className="text-xs font-medium text-gray-700 dark:text-gray-300"
                    >
                      Description
                    </label>
                    <textarea
                      id="project-description"
                      maxLength={1000}
                      rows={3}
                      value={projectDescription}
                      onChange={(event) =>
                        setProjectDescription(event.target.value)
                      }
                      placeholder="What is this board about?"
                      className="resize-none rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setProjectModalOpen(false)}
                      className="rounded-lg px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isCreatingProject || !projectName.trim()}
                      className="rounded-lg bg-[var(--tf-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--tf-primary-hover)] disabled:opacity-50"
                    >
                      {isCreatingProject ? "Creating..." : "Create Board"}
                    </button>
                  </div>
                </form>
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </div>
  );
};

export default TaskContent;
