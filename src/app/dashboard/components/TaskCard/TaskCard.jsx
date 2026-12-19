"use client";

import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Flag,
  FolderKanban,
  MoreVertical,
  RotateCcw,
  Tag,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import React, { useEffect, useId, useRef, useState } from "react";
import TaskComments from "./TaskComments";

const PRIORITY_CONFIG = {
  high: {
    chip: "clay-chip-high",
    icon: Flag,
    label: "High",
    textClass: "text-danger",
  },
  medium: {
    chip: "clay-chip-medium",
    icon: Flag,
    label: "Medium",
    textClass: "text-warn",
  },
  low: {
    chip: "clay-chip-low",
    icon: Flag,
    label: "Low",
    textClass: "text-success",
  },
};

const STATUS_CONFIG = {
  todo: {
    label: "To do",
    chip: "clay-chip-todo",
    textClass: "text-ink-soft",
  },
  in_progress: {
    label: "In progress",
    chip: "clay-chip-progress",
    textClass: "text-info",
  },
  done: {
    label: "Completed",
    chip: "clay-chip-done",
    textClass: "text-success",
  },
};

const formatDisplayDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
};

const getDueDateStatus = (value, isCompleted) => {
  if (!value || isCompleted) return null;
  const due = new Date(value);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const days = Math.ceil((due - today) / 86400000);
  if (days < 0) return { text: "Overdue", color: "danger" };
  if (days === 0) return { text: "Today", color: "warning" };
  if (days === 1) return { text: "Tomorrow", color: "primary" };
  return { text: `${days} days left`, color: "default" };
};

const toDateInputValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const memberUserId = (member) =>
  String(member?.userId || member?.user?._id || "");

const memberDisplayName = (member) =>
  member?.user?.name ||
  member?.user?.email ||
  member?.name ||
  member?.email ||
  null;

const memberPhotoUrl = (member) =>
  member?.user?.photoURL || member?.photoURL || null;

const findAcceptedMember = (userId, projectId, members) => {
  if (!userId) return null;
  return (
    members.find((member) => {
      if (member?.state && member.state !== "accepted") return false;
      if (
        projectId &&
        member?.projectId &&
        String(member.projectId) !== String(projectId)
      ) {
        return false;
      }
      return memberUserId(member) === String(userId);
    }) ?? null
  );
};

const getProjectMembers = (projectId, members) =>
  members.filter((member) => {
    if (!member) return false;
    if (member.state && member.state !== "accepted") return false;
    if (
      projectId &&
      member.projectId &&
      String(member.projectId) !== String(projectId)
    ) {
      return false;
    }
    return Boolean(memberUserId(member));
  });

const TAG_TONES = [
  "bg-[#fce7f3] text-[#be185d] dark:bg-pink-500/20 dark:text-pink-300",
  "bg-[#ffedd5] text-[#c2410c] dark:bg-orange-500/20 dark:text-orange-300",
  "bg-[#e0f2fe] text-[#0369a1] dark:bg-sky-500/20 dark:text-sky-300",
  "bg-[#f3e8ff] text-[#7e22ce] dark:bg-purple-500/20 dark:text-purple-300",
  "bg-[#dcfce7] text-[#15803d] dark:bg-emerald-500/20 dark:text-emerald-300",
];

const getTagTone = (label = "") => {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) % TAG_TONES.length;
  }
  return TAG_TONES[Math.abs(hash) % TAG_TONES.length];
};

const formatShortDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
};

const TaskCard = ({
  job = {},
  onCompleteChange,
  onUpdateTask,
  onEdit,
  members = [],
  variant = "default",
  draggable = false,
  isDragging = false,
  onDragStart,
  onDragEnd,
  showCovers = true,
}) => {
  const {
    _id = "",
    createdAt,
    createdBy,
    description,
    dueDate,
    isComplete,
    assigneeId,
    photoURL,
    projectId,
    projectName,
    priority,
    status,
    tags,
    title,
    updatedAt,
    deliverables,
  } = job;

  const isCompleted = isComplete === true || status === "done";
  const [isHovered, setIsHovered] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [editTitle, setEditTitle] = useState(title || "");
  const [editDescription, setEditDescription] = useState(description || "");
  const [editStatus, setEditStatus] = useState(
    isCompleted ? "done" : status || "todo",
  );
  const [editPriority, setEditPriority] = useState(
    priority?.toLowerCase() || "medium",
  );
  const [editDueDate, setEditDueDate] = useState(toDateInputValue(dueDate));
  const [editAssigneeId, setEditAssigneeId] = useState(assigneeId || "");
  const [editTagsText, setEditTagsText] = useState((tags || []).join(", "));
  const [formError, setFormError] = useState(null);

  const modalRef = useRef(null);
  const modalHeadingId = useId();

  const syncEditFields = () => {
    setEditTitle(title || "");
    setEditDescription(description || "");
    setEditStatus(isCompleted ? "done" : status || "todo");
    setEditPriority(priority?.toLowerCase() || "medium");
    setEditDueDate(toDateInputValue(dueDate));
    setEditAssigneeId(assigneeId || "");
    setEditTagsText((tags || []).join(", "));
  };

  const assignee = findAcceptedMember(assigneeId, projectId, members);
  const creator = findAcceptedMember(createdBy, projectId, members);
  const projectTeam = getProjectMembers(projectId, members);

  const assigneeName = memberDisplayName(assignee);
  const assigneePhoto = memberPhotoUrl(assignee);
  const assigneeInitial = assigneeName?.charAt(0).toUpperCase() || "?";
  const creatorName = memberDisplayName(creator);
  const creatorPhoto = memberPhotoUrl(creator);
  const creatorInitial = creatorName?.charAt(0).toUpperCase() || "?";

  const priorityKey = priority?.toLowerCase() || "medium";
  const currentPriority =
    PRIORITY_CONFIG[priorityKey] || PRIORITY_CONFIG.medium;
  const PriorityIcon = currentPriority.icon;

  const statusKey = isCompleted
    ? "done"
    : status && status in STATUS_CONFIG
      ? status
      : "todo";
  const currentStatus = STATUS_CONFIG[statusKey];

  const handleCompleteToggle = (checked) => {
    if (onCompleteChange && _id) {
      onCompleteChange(_id, checked);
    }
  };

  const openDetailsModal = (startInEdit = false) => {
    setFormError(null);
    if (startInEdit) syncEditFields();
    setIsEditing(startInEdit);
    setIsModalOpen(true);
    if (modalRef.current && !modalRef.current.open) {
      modalRef.current.showModal();
    }
  };

  const closeDetailsModal = () => {
    setIsEditing(false);
    setFormError(null);
    setIsModalOpen(false);
    if (modalRef.current?.open) {
      modalRef.current.close();
    }
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDetailsModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen]);

  const handleEditTrigger = () => {
    if (onEdit) {
      onEdit(job);
      return;
    }
    openDetailsModal(true);
  };

  const beginEditing = () => {
    syncEditFields();
    setFormError(null);
    setIsEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setFormError("Project task title is required.");
      return;
    }

    const parsedTags = editTagsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (onUpdateTask && _id) {
      const saved = await onUpdateTask(_id, {
        title: trimmedTitle,
        description: editDescription.trim(),
        status: editStatus,
        isComplete: editStatus === "done",
        priority: editPriority,
        dueDate: editDueDate || undefined,
        assigneeId: editAssigneeId || null,
        tags: parsedTags,
      });
      if (!saved) return;
    }

    setFormError(null);
    setIsEditing(false);
  };

  const dueDateStatus = getDueDateStatus(dueDate, isCompleted);
  const formattedDueDate = formatDisplayDate(dueDate);
  const createdDate = formatDisplayDate(createdAt);
  const updatedDate = formatDisplayDate(updatedAt);
  const hasVisibleImage = Boolean(photoURL) && failedImageUrl !== photoURL;

  const dueTone =
    dueDateStatus?.color === "danger"
      ? "danger"
      : dueDateStatus?.color === "warning"
        ? "warn"
        : dueDateStatus?.color === "primary"
          ? "info"
          : undefined;

  const isKanban = variant === "kanban";
  const shortDueDate = formatShortDate(dueDate);
  const taskCode = _id ? `TF-${String(_id).slice(-4).toUpperCase()}` : "TF-NEW";
  const isDueToday = dueDateStatus?.text === "Today";
  const isOverdue = dueDateStatus?.color === "danger";
  const isHighlightedProgress =
    statusKey === "in_progress" && (priorityKey === "high" || isDueToday || isOverdue);

  return (
    <>
      {isKanban ? (
        <article
          data-testid={`task-card-${_id}`}
          data-completed={isCompleted ? "true" : "false"}
          draggable={draggable}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onClick={() => openDetailsModal(false)}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`clay-card clay-kanban-card group flex w-full cursor-grab flex-col gap-3 p-4 transition-all active:cursor-grabbing ${
            isDragging
              ? "scale-[1.02] opacity-75 ring-2 ring-[var(--clay-accent)]/40"
              : isCompleted
                ? ""
                : isHighlightedProgress
                  ? "clay-kanban-card--highlighted"
                  : ""
          }`}
        >
          {/* Top Row: Badges + Task Code */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {!isCompleted && priorityKey === "high" && (
                <span className="clay-alert clay-alert-error inline-flex items-center gap-1 px-2 py-0.5 text-[11px]">
                  <Flag size={11} aria-hidden="true" />
                  High Priority
                </span>
              )}
              {!isCompleted && (isDueToday || isOverdue) && (
                <span className="clay-alert clay-alert-warn inline-flex items-center gap-1 px-2 py-0.5 text-[11px]">
                  <Clock size={11} aria-hidden="true" />
                  {isOverdue ? "Overdue" : "Due Today"}
                </span>
              )}
              {tags && tags.length > 0 ? (
                tags.slice(0, 2).map((tag, index) => (
                  <span
                    key={`${tag}-${index}`}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      isCompleted
                        ? "clay-chip clay-chip-done"
                        : getTagTone(tag)
                    }`}
                  >
                    {tag}
                  </span>
                ))
              ) : (
                (isCompleted || (priorityKey !== "high" && !isDueToday && !isOverdue)) && (
                  <span className={`clay-chip ${currentPriority.chip}`}>
                    {currentPriority.label}
                  </span>
                )
              )}
            </div>
            <span className="shrink-0 text-[11px] font-medium tabular-nums text-[var(--clay-ink-faint)]">
              {taskCode}
            </span>
          </div>

          {/* Middle Row: Checkbox + Title & Description */}
          <div className="flex items-start gap-2.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={isCompleted}
              aria-label={`Mark "${title || "task"}" ${isCompleted ? "incomplete" : "complete"}`}
              onClick={(e) => {
                e.stopPropagation();
                handleCompleteToggle(!isCompleted);
              }}
              className="clay-check mt-0.5"
            >
              {isCompleted && <Check size={11} strokeWidth={3.2} aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openDetailsModal(false);
              }}
              className="min-w-0 flex-1 rounded text-left text-[var(--clay-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--clay-accent)]"
            >
              <h3
                className={`mb-1 text-[14px] leading-snug line-clamp-2 ${
                  isCompleted
                    ? "font-medium text-[var(--clay-ink-soft)] line-through"
                    : "font-semibold text-[var(--clay-ink)] group-hover:text-[var(--clay-accent-deep)]"
                }`}
              >
                {title || "Untitled Task"}
              </h3>
              {description && (
                <p
                  className={`text-[12px] leading-relaxed line-clamp-2 ${
                    isCompleted
                      ? "text-[var(--clay-ink-soft)]/80"
                      : "text-[var(--clay-ink-soft)]"
                  }`}
                >
                  {description}
                </p>
              )}
            </button>
          </div>

          {/* Optional Cover Image */}
          {showCovers && hasVisibleImage && (
            <div className="relative h-32 w-full overflow-hidden rounded-2xl bg-[var(--clay-surface-lo)] ring-1 ring-[var(--clay-line)]">
              <Image
                fill
                unoptimized
                src={photoURL}
                alt={title || "Task cover"}
                referrerPolicy="no-referrer"
                onError={() => setFailedImageUrl(photoURL)}
                sizes="(max-width: 768px) 90vw, 28vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
          )}

          {/* Footer Row: Date/Status + Assignee Avatar */}
          <div className="flex items-center justify-between border-t border-[var(--clay-line)] pt-2.5 text-[11px] text-[var(--clay-ink-soft)]">
            <div className="flex items-center gap-3">
              {isCompleted ? (
                <span className="inline-flex items-center gap-1 font-medium text-success">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  Completed{updatedDate ? ` ${formatShortDate(updatedAt)}` : ""}
                </span>
              ) : shortDueDate ? (
                <span
                  data-tone={dueTone}
                  className={`inline-flex items-center gap-1 tabular-nums ${
                    isDueToday || isOverdue
                      ? "clay-meta font-medium"
                      : ""
                  }`}
                >
                  <Calendar
                    size={13}
                    aria-hidden="true"
                    className={
                      isDueToday || isOverdue
                        ? "text-warn"
                        : "text-[var(--clay-ink-faint)]"
                    }
                  />
                  {isDueToday ? "Today" : shortDueDate}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[var(--clay-ink-faint)]">
                  <Calendar size={13} aria-hidden="true" />
                  No date
                </span>
              )}
            </div>

            {assigneeName ? (
              <div
                title={`Assigned to ${assigneeName}`}
                className="clay-avatar h-6 w-6 text-[10px] font-semibold"
              >
                {assigneePhoto ? (
                  <Image
                    width={24}
                    height={24}
                    unoptimized
                    src={assigneePhoto}
                    alt={assigneeName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{assigneeInitial}</span>
                )}
              </div>
            ) : (
              <div
                title="Unassigned"
                className="clay-avatar clay-inset-sm h-6 w-6 text-[10px] font-medium"
              >
                ?
              </div>
            )}
          </div>
        </article>
      ) : (
      <div
        data-testid={`task-card-${_id}`}
        data-completed={isCompleted ? "true" : "false"}
        onClick={() => openDetailsModal(false)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="clay-card group mb-5 w-full cursor-pointer break-inside-avoid p-5 sm:mb-6 sm:p-6"
      >
        {/* Header Section */}
        <div className="mb-3 flex items-start justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
            {/* Clay checkbox — stops card click */}
            <div
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="flex shrink-0 items-center pt-0.5"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={isCompleted}
                aria-label={`Mark "${title || "task"}" complete`}
                onClick={() => handleCompleteToggle(!isCompleted)}
                className="clay-check"
              >
                <Check size={14} strokeWidth={3.25} />
              </button>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`clay-chip ${currentStatus.chip}`}>
                  {currentStatus.label}
                </span>

                <span className={`clay-chip ${currentPriority.chip}`}>
                  <PriorityIcon size={11} strokeWidth={3} />
                  {currentPriority.label}
                </span>
              </div>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="shrink-0"
          >
            <button
              type="button"
              aria-label={`Edit ${title || "task"}`}
              onClick={handleEditTrigger}
              className={`clay-btn clay-btn-sm h-8 min-h-0 px-2.5 text-[11px] sm:px-3.5 ${
                isHovered ? "clay-btn-primary" : "clay-btn-ghost"
              }`}
            >
              <MoreVertical size={14} className="sm:hidden" />
              <span className="hidden sm:inline">Edit</span>
              <Edit3 size={13} className="hidden sm:inline" />
            </button>
          </div>
        </div>

        {/* Interactive Content Trigger */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openDetailsModal(false);
          }}
          aria-label={`View details for ${title || "project task"}`}
          className="w-full rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--clay-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
        >
          <div className="mb-4">
            <h3
              className={`mb-1 text-base font-extrabold tracking-tight transition-colors sm:text-lg ${
                isCompleted
                  ? "text-ink-faint line-through decoration-[1.5px] decoration-[color:var(--clay-ink-faint)]"
                  : "text-ink group-hover:text-[color:var(--clay-accent)]"
              } line-clamp-2`}
            >
              {title || "Untitled Project Task"}
            </h3>

            {description && (
              <p
                className={`text-[13px] leading-relaxed line-clamp-2 ${
                  isCompleted ? "text-ink-faint line-through" : "text-ink-soft"
                }`}
              >
                {description}
              </p>
            )}

            {tags && tags.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {tags.slice(0, 3).map((tag, index) => (
                  <span
                    key={index}
                    className="clay-chip normal-case tracking-normal"
                  >
                    {tag}
                  </span>
                ))}
                {tags.length > 3 && (
                  <span className="clay-meta h-5 px-1.5 text-[10px]">
                    +{tags.length - 3}
                  </span>
                )}
              </div>
            )}
          </div>

          {hasVisibleImage && (
            <div className="relative mb-4 h-40 w-full overflow-hidden rounded-[22px] bg-[var(--clay-surface-lo)] ring-1 ring-[var(--clay-line)] sm:h-44">
              <Image
                fill
                unoptimized
                src={photoURL}
                alt={title || "Project image"}
                referrerPolicy="no-referrer"
                onError={() => setFailedImageUrl(photoURL)}
                sizes="(max-width: 640px) 94vw, (max-width: 1280px) 45vw, 30vw"
                className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
              />
            </div>
          )}
        </button>

        {/* Footer Section */}
        <div className="mt-auto flex flex-col gap-2.5 border-t clay-line pt-3 text-xs">
          <div className="flex w-full flex-col items-start justify-between gap-2 sm:flex-row sm:items-center sm:gap-3">
            {formattedDueDate ? (
              <div
                className={`clay-meta flex-wrap tabular-nums ${
                  dueDateStatus?.color === "danger" ? "font-extrabold" : ""
                }`}
                data-tone={dueTone}
              >
                <Calendar size={13} className="shrink-0" />
                <span>{formattedDueDate}</span>
                {dueDateStatus && (
                  <span className="font-extrabold">· {dueDateStatus.text}</span>
                )}
              </div>
            ) : (
              <span className="clay-meta text-ink-faint">
                <Calendar size={13} />
                No due date
              </span>
            )}

            {assigneeName && (
              <div className="flex min-w-0 items-center gap-2 text-ink-soft">
                <div
                  className="clay-avatar h-7 w-7 text-[10px]"
                  data-tone="violet"
                  aria-label={`Assigned to ${assigneeName}`}
                >
                  {assigneePhoto ? (
                    <Image
                      width={28}
                      height={28}
                      unoptimized
                      alt={assigneeName}
                      src={assigneePhoto}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{assigneeInitial}</span>
                  )}
                </div>
                <span className="max-w-32 truncate text-xs font-bold">
                  {assigneeName}
                </span>
              </div>
            )}
          </div>

          {(creatorName || createdDate || updatedDate) && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-faint tabular-nums">
              {creatorName && <span>Created by {creatorName}</span>}
              {creatorName && createdDate && <span aria-hidden="true">·</span>}
              {createdDate && <span>Created {createdDate}</span>}
              {updatedDate && updatedDate !== createdDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Updated {updatedDate}</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Claymorphism Project Details Modal */}
      <dialog
        ref={modalRef}
        id={`task-details-modal-${_id}`}
        aria-labelledby={modalHeadingId}
        data-open={isModalOpen ? "true" : "false"}
        onClose={() => {
          setIsModalOpen(false);
          setIsEditing(false);
          setFormError(null);
        }}
        onClick={(event) => {
          // Clicks on the native ::backdrop are retargeted to the dialog.
          if (event.target === event.currentTarget) closeDetailsModal();
        }}
        className="clay-dialog w-[min(94vw,42rem)]"
      >
        <div className="clay flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[2rem] sm:rounded-[2.25rem]">
          {hasVisibleImage ? (
            <div className="relative h-44 w-full shrink-0 overflow-hidden bg-[var(--clay-surface-lo)] sm:h-52">
              <Image
                fill
                unoptimized
                src={photoURL}
                alt={title || "Project preview"}
                referrerPolicy="no-referrer"
                onError={() => setFailedImageUrl(photoURL)}
                sizes="(max-width: 640px) 94vw, 42rem"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/30" />

              <button
                type="button"
                onClick={closeDetailsModal}
                aria-label="Close project details modal"
                className="clay-icon-btn clay-icon-btn-sm absolute right-4 top-4"
                style={{
                  background: "rgba(255,255,255,0.92)",
                  color: "#2a3142",
                }}
              >
                <X size={16} />
              </button>

              <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-center gap-2 text-xs text-white/90">
                <span className="font-bold">
                  {projectName ||
                    (projectId ? `Project ${projectId}` : "Project Details")}
                </span>
                <span aria-hidden="true">·</span>
                <span>{currentStatus.label}</span>
                <span aria-hidden="true">·</span>
                <span>{currentPriority.label} Priority</span>
              </div>
            </div>
          ) : (
            <div className="flex shrink-0 items-center justify-between gap-3 border-b clay-line px-5 py-4 sm:px-6">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                <span
                  className="clay-avatar h-7 w-7 text-[10px]"
                  data-tone="blue"
                >
                  <FolderKanban size={13} />
                </span>
                <span className="truncate font-extrabold text-ink">
                  {projectName ||
                    (projectId ? `Project ${projectId}` : "Project Details")}
                </span>
                <span className={`clay-chip ${currentStatus.chip}`}>
                  {currentStatus.label}
                </span>
                <span className={`clay-chip ${currentPriority.chip}`}>
                  {currentPriority.label} Priority
                </span>
              </div>
              <button
                type="button"
                onClick={closeDetailsModal}
                aria-label="Close project details modal"
                className="clay-icon-btn clay-icon-btn-sm shrink-0"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div className="clay-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-7">
            {isEditing ? (
              <form
                id={`edit-task-form-${_id}`}
                onSubmit={handleSaveEdit}
                className="space-y-4"
              >
                <div>
                  <h3
                    id={modalHeadingId}
                    className="text-xl font-extrabold tracking-tight text-ink"
                  >
                    Edit Project Task
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-faint">
                    Update details, schedule, and team assignment.
                  </p>
                </div>

                {formError && (
                  <div role="alert" className="clay-alert clay-alert-error">
                    {formError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor={`edit-title-${_id}`}
                    className="mb-1.5 block text-xs font-extrabold text-ink-soft"
                  >
                    Title
                  </label>
                  <input
                    id={`edit-title-${_id}`}
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Enter task title"
                    className="clay-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`edit-desc-${_id}`}
                    className="mb-1.5 block text-xs font-extrabold text-ink-soft"
                  >
                    Description
                  </label>
                  <textarea
                    id={`edit-desc-${_id}`}
                    rows={4}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Describe scope and expected outcomes"
                    className="clay-textarea"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`edit-status-${_id}`}
                      className="mb-1.5 block text-xs font-extrabold text-ink-soft"
                    >
                      Status
                    </label>
                    <div className="clay-select-wrap">
                      <select
                        id={`edit-status-${_id}`}
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="clay-select"
                      >
                        <option value="todo">To do</option>
                        <option value="in_progress">In progress</option>
                        <option value="done">Completed</option>
                      </select>
                      <ChevronDown size={15} />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`edit-priority-${_id}`}
                      className="mb-1.5 block text-xs font-extrabold text-ink-soft"
                    >
                      Priority
                    </label>
                    <div className="clay-select-wrap">
                      <select
                        id={`edit-priority-${_id}`}
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value)}
                        className="clay-select"
                      >
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                      <ChevronDown size={15} />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`edit-due-${_id}`}
                      className="mb-1.5 block text-xs font-extrabold text-ink-soft"
                    >
                      Due Date
                    </label>
                    <input
                      id={`edit-due-${_id}`}
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="clay-input tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`edit-assignee-${_id}`}
                      className="mb-1.5 block text-xs font-extrabold text-ink-soft"
                    >
                      Assignee
                    </label>
                    <div className="clay-select-wrap">
                      <select
                        id={`edit-assignee-${_id}`}
                        value={editAssigneeId}
                        onChange={(e) => setEditAssigneeId(e.target.value)}
                        className="clay-select"
                      >
                        <option value="">Unassigned</option>
                        {projectTeam.map((member) => (
                          <option
                            key={memberUserId(member)}
                            value={memberUserId(member)}
                          >
                            {memberDisplayName(member)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={15} />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`edit-tags-${_id}`}
                      className="mb-1.5 block text-xs font-extrabold text-ink-soft"
                    >
                      Tags (comma separated)
                    </label>
                    <input
                      id={`edit-tags-${_id}`}
                      type="text"
                      value={editTagsText}
                      onChange={(e) => setEditTagsText(e.target.value)}
                      placeholder="Design, Accessibility, Q4"
                      className="clay-input"
                    />
                  </div>
                </div>
              </form>
            ) : (
              <div className="space-y-5">
                <div>
                  <h3
                    id={modalHeadingId}
                    className={`text-xl font-extrabold tracking-tight text-balance sm:text-2xl ${
                      isCompleted
                        ? "text-ink-faint line-through decoration-[1.5px]"
                        : "text-ink"
                    }`}
                  >
                    {title || "Untitled Project Task"}
                  </h3>

                  {description ? (
                    <p className="mt-2.5 text-sm leading-relaxed whitespace-pre-line text-ink-soft sm:text-[15px]">
                      {description}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm italic text-ink-faint">
                      No project description provided yet.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="clay-inset rounded-2xl p-3.5">
                    <dt className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-faint">
                      Status
                    </dt>
                    <dd
                      className={`text-sm font-extrabold ${currentStatus.textClass}`}
                    >
                      {currentStatus.label}
                    </dd>
                  </div>

                  <div className="clay-inset rounded-2xl p-3.5">
                    <dt className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-faint">
                      Priority
                    </dt>
                    <dd
                      className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${currentPriority.textClass}`}
                    >
                      <PriorityIcon size={13} strokeWidth={3} />
                      <span>{currentPriority.label}</span>
                    </dd>
                  </div>

                  <div className="clay-inset rounded-2xl p-3.5">
                    <dt className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-faint">
                      Due Date
                    </dt>
                    <dd className="text-sm font-extrabold tabular-nums text-ink">
                      {formattedDueDate || "Unscheduled"}
                      {dueDateStatus && (
                        <span
                          className={`mt-0.5 block text-[11px] font-extrabold ${
                            dueDateStatus.color === "danger"
                              ? "text-danger"
                              : dueDateStatus.color === "warning"
                                ? "text-warn"
                                : dueDateStatus.color === "primary"
                                  ? "text-info"
                                  : "text-ink-faint"
                          }`}
                        >
                          {dueDateStatus.text}
                        </span>
                      )}
                    </dd>
                  </div>
                </div>

                {deliverables && deliverables.length > 0 && (
                  <div>
                    <h4 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-ink-faint">
                      Key Deliverables
                    </h4>
                    <ul className="space-y-2 text-sm text-ink-soft">
                      {deliverables.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <CheckCircle2
                            size={15}
                            strokeWidth={2.5}
                            className={`mt-0.5 shrink-0 ${
                              isCompleted ? "text-success" : "text-ink-faint"
                            }`}
                          />
                          <span
                            className={
                              isCompleted ? "text-ink-faint line-through" : ""
                            }
                          >
                            {item}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {tags && tags.length > 0 && (
                  <div className="flex items-start gap-2 text-xs">
                    <Tag size={14} className="mt-1 shrink-0 text-ink-faint" />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {tags.map((tag, index) => (
                        <span key={`${tag}-${index}`} className="clay-chip">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 border-t clay-line pt-5 sm:grid-cols-2">
                  <div className="clay-sm rounded-2xl p-4">
                    <span className="mb-2 block text-[10px] font-extrabold uppercase tracking-wider text-ink-faint">
                      Assigned Owner
                    </span>
                    {assigneeName ? (
                      <div className="flex items-center gap-2.5">
                        <div
                          className="clay-avatar h-10 w-10 text-sm"
                          data-tone="violet"
                        >
                          {assigneePhoto ? (
                            <Image
                              width={100}
                              height={100}
                              alt={assigneeName}
                              src={assigneePhoto}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>{assigneeInitial}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-ink">
                            {assigneeName}
                          </p>
                          <p className="truncate text-xs text-ink-faint">
                            {assignee?.role ||
                              assignee?.user?.email ||
                              assignee?.email ||
                              "Project member"}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-ink-faint">Unassigned</p>
                    )}
                  </div>

                  <div className="clay-sm rounded-2xl p-4">
                    <span className="mb-2 block text-[10px] font-extrabold uppercase tracking-wider text-ink-faint">
                      Created By &amp; Activity
                    </span>
                    {creatorName ? (
                      <div className="flex items-center gap-2.5">
                        <div
                          className="clay-avatar h-10 w-10 text-sm"
                          data-tone="blue"
                        >
                          {creatorPhoto ? (
                            <Image
                              width={100}
                              height={100}
                              alt={creatorName}
                              src={creatorPhoto}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>{creatorInitial}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-ink">
                            {creatorName}
                          </p>
                          <p className="truncate text-xs tabular-nums text-ink-faint">
                            {createdDate ? `Created ${createdDate}` : "Creator"}
                            {updatedDate && updatedDate !== createdDate
                              ? ` · Updated ${updatedDate}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs tabular-nums text-ink-faint">
                        <Clock size={13} />
                        <span>
                          {createdDate
                            ? `Created ${createdDate}`
                            : "No timestamp"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {projectTeam.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t clay-line pt-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-ink-faint">
                      <Users size={14} />
                      <span>
                        Project Team ({projectTeam.length} accepted{" "}
                        {projectTeam.length === 1 ? "member" : "members"})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {projectTeam.map((member, index) => {
                          const tones = [
                            "violet",
                            "blue",
                            "green",
                            "amber",
                            "rose",
                          ];
                          return (
                            <div
                              key={member._id || member.email || member.name}
                              className="clay-avatar h-6 w-6 text-[9px] ring-2 ring-[var(--clay-surface-hi)]"
                              data-tone={tones[index % tones.length]}
                              title={member.name || member.email || "Member"}
                            >
                              {(member.name || member.email || "?")
                                .charAt(0)
                                .toUpperCase()}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <div className="border-t clay-line pt-5">
                  <TaskComments
                    taskId={_id}
                    members={members}
                    enabled={isModalOpen}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Modal Action Bar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t clay-line bg-[color:color-mix(in_srgb,var(--clay-surface-lo)_55%,transparent)] px-5 py-4 sm:px-6">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setIsEditing(false);
                  }}
                  className="clay-btn clay-btn-sm clay-btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form={`edit-task-form-${_id}`}
                  className="clay-btn clay-btn-sm clay-btn-primary"
                >
                  Save Changes
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleCompleteToggle(!isCompleted)}
                  className={`clay-btn clay-btn-sm gap-1.5 ${
                    isCompleted ? "clay-btn-ghost" : "clay-btn-success"
                  }`}
                >
                  {isCompleted ? (
                    <>
                      <RotateCcw size={14} />
                      <span>Reopen Task</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} />
                      <span>Mark Complete</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  {onUpdateTask && (
                    <button
                      type="button"
                      onClick={beginEditing}
                      className="clay-btn clay-btn-sm clay-btn-ghost gap-1.5"
                    >
                      <Edit3 size={14} />
                      <span>Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeDetailsModal}
                    className="clay-btn clay-btn-sm clay-btn-ghost"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
};

export default TaskCard;
