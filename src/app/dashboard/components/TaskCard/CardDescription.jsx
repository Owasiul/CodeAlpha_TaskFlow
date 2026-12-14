"use client";

import {
  FileText,
  MessageSquare,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";

const TASK_TITLE_MAX = 120;
const TASK_DESCRIPTION_MAX = 2000;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const MAX_COMMENT_LENGTH = 500;
const MAX_COMMENTS = 20;

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-sm focus:border-violet-500 dark:focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:focus:ring-violet-400/25 disabled:cursor-not-allowed disabled:opacity-60 transition-colors";

const LABEL_CLASS =
  "block mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300";

const formatIsoDateLocal = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addDaysIso = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatIsoDateLocal(date);
};

const isValidDateOnly = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const getAssignableProjectMembers = (projectId, members = []) => {
  const seen = new Set();
  return members.reduce((acc, member) => {
    if (!member) return acc;
    if (member.state && member.state !== "accepted") return acc;
    if (
      projectId &&
      member.projectId &&
      String(member.projectId) !== String(projectId)
    ) {
      return acc;
    }
    const id = String(member.userId || member.user?._id || member._id || "");
    if (!id || seen.has(id)) return acc;
    seen.add(id);
    acc.push({
      id,
      label:
        member.user?.name ||
        member.user?.email ||
        member.name ||
        member.email ||
        "Project member",
    });
    return acc;
  }, []);
};

const resolveDefaultProjectId = (defaultProjectId, projects = []) => {
  if (
    defaultProjectId &&
    defaultProjectId !== "all" &&
    projects.some((p) => String(p._id) === String(defaultProjectId))
  ) {
    return String(defaultProjectId);
  }
  return projects[0]?._id ? String(projects[0]._id) : "";
};

const formatTime = (iso) => {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

const SectionHeading = ({ icon, title, badge }) => (
  <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-200 dark:border-slate-700">
    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-violet-200 dark:border-violet-900/60 bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400">
      {icon}
    </span>
    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
      {title}
    </h4>
    {badge > 0 && (
      <span className="ml-auto rounded-full border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/60 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300 tabular-nums">
        {badge}
      </span>
    )}
  </div>
);

const PRIORITY_OPTIONS = [
  { value: "high", label: "High", dot: "bg-red-500" },
  { value: "medium", label: "Medium", dot: "bg-amber-500" },
  { value: "low", label: "Low", dot: "bg-emerald-500" },
];

const STATUS_OPTIONS = [
  { value: "todo", label: "To do", dot: "bg-slate-400" },
  { value: "in_progress", label: "In progress", dot: "bg-blue-500" },
  { value: "done", label: "Done", dot: "bg-emerald-500" },
];

// changing the project 
const SegmentControl = ({ value, onChange, options, label }) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="grid grid-cols-3 gap-1 p-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800"
  >
    {options.map((opt) => {
      const isActive = value === opt.value;
      return (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={isActive}
          onClick={() => onChange(opt.value)}
          className={`h-8 rounded-md text-xs font-medium transition-all inline-flex items-center justify-center gap-1.5 ${
            isActive
              ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm border border-slate-300 dark:border-slate-500"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 border border-transparent"
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${opt.dot}`} />
          {opt.label}
        </button>
      );
    })}
  </div>
);

export const NewTaskModal = ({
  isOpen = false,
  onClose,
  projects = [],
  members = [],
  defaultProjectId = "",
  onCreateTask,
}) => {
  const dialogRef = useRef(null);
  const titleInputRef = useRef(null);
  const baseId = useId();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [priority, setPriority] = useState("medium");
  const [status, setStatus] = useState("todo");
  const [dueDate, setDueDate] = useState(() => addDaysIso(5));
  const [assigneeId, setAssigneeId] = useState("");
  const [tags, setTags] = useState([]);
  const [tagDraft, setTagDraft] = useState("");
  const [comments, setComments] = useState([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const projectId = useMemo(() => {
    if (
      selectedProjectId &&
      projects.some((p) => String(p._id) === String(selectedProjectId))
    ) {
      return String(selectedProjectId);
    }
    return resolveDefaultProjectId(defaultProjectId, projects);
  }, [selectedProjectId, defaultProjectId, projects]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => titleInputRef.current?.focus());
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const projectTeam = useMemo(
    () => getAssignableProjectMembers(projectId, members),
    [projectId, members]
  );

  const handleProjectChange = (nextProjectId) => {
    setSelectedProjectId(nextProjectId);
    const nextTeam = getAssignableProjectMembers(nextProjectId, members);
    if (assigneeId && !nextTeam.some((member) => member.id === assigneeId)) {
      setAssigneeId("");
    }
    if (error) setError(null);
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setSelectedProjectId("");
    setPriority("medium");
    setStatus("todo");
    setDueDate(addDaysIso(5));
    setAssigneeId("");
    setTags([]);
    setTagDraft("");
    setComments([]);
    setCommentDraft("");
    setError(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setSelectedProjectId("");
    setError(null);
    onClose?.();
  };

  // ---- Tags -----------------------------------------------------------
  const addTag = (raw) => {
    const tag = raw.trim();
    if (!tag) return;
    if (tags.length >= MAX_TAGS) {
      toast.error(`You can add at most ${MAX_TAGS} tags.`);
      return;
    }
    if (tag.length > MAX_TAG_LENGTH) {
      toast.error(`Each tag must be at most ${MAX_TAG_LENGTH} characters.`);
      return;
    }
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      setTagDraft("");
      return;
    }
    setTags([...tags, tag]);
    setTagDraft("");
  };

  const handleTagKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagDraft);
    } else if (e.key === "Backspace" && !tagDraft && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  };

  const handleTagPaste = (e) => {
    const text = e.clipboardData?.getData("text");
    if (text && text.includes(",")) {
      e.preventDefault();
      const nextTags = [...tags];
      for (const raw of text.split(",")) {
        const candidate = raw.trim();
        if (!candidate) continue;
        if (nextTags.length >= MAX_TAGS) break;
        if (candidate.length > MAX_TAG_LENGTH) continue;
        if (nextTags.some((t) => t.toLowerCase() === candidate.toLowerCase()))
          continue;
        nextTags.push(candidate);
      }
      setTags(nextTags);
      setTagDraft("");
    }
  };

  const removeTag = (tag) => setTags(tags.filter((t) => t !== tag));

  // ---- Comments -------------------------------------------------------
  const addComment = () => {
    const text = commentDraft.trim();
    if (!text) return;
    if (comments.length >= MAX_COMMENTS) {
      toast.error(`You can add at most ${MAX_COMMENTS} comments.`);
      return;
    }
    if (text.length > MAX_COMMENT_LENGTH) {
      toast.error(`Comments must be at most ${MAX_COMMENT_LENGTH} characters.`);
      return;
    }
    setComments((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text,
        createdAt: new Date().toISOString(),
      },
    ]);
    setCommentDraft("");
  };

  const removeComment = (id) =>
    setComments((prev) => prev.filter((c) => c.id !== id));

  // ---- Submit ---------------------------------------------------------
  const validateFields = () => {
    if (!projectId) return "Create or select a project before adding tasks.";

    const trimmedTitle = title.trim();
    if (!trimmedTitle) return "Please enter a task title before creating.";
    if (trimmedTitle.length > TASK_TITLE_MAX) {
      return `Title must be at most ${TASK_TITLE_MAX} characters.`;
    }
    if (description.trim().length > TASK_DESCRIPTION_MAX) {
      return `Description must be at most ${TASK_DESCRIPTION_MAX} characters.`;
    }
    if (!isValidDateOnly(dueDate)) return "Please choose a valid due date.";

    if (tags.length > MAX_TAGS) return `You can add at most ${MAX_TAGS} tags.`;
    if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
      return `Each tag must be at most ${MAX_TAG_LENGTH} characters.`;
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Fold in a pending tag draft so users don't have to hit Enter first.
    let effectiveTags = tags;
    const pending = tagDraft.trim();
    if (
      pending &&
      tags.length < MAX_TAGS &&
      pending.length <= MAX_TAG_LENGTH &&
      !tags.some((t) => t.toLowerCase() === pending.toLowerCase())
    ) {
      effectiveTags = [...tags, pending];
    }

    const validationError = validateFields();
    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      projectId,
      status,
      priority,
      dueDate,
      assigneeId: assigneeId || null,
      tags: effectiveTags,
      // Initial comments are persisted with the task on create.
      // Adapt this shape to whatever your API expects.
      comments: comments.map((c) => ({
        text: c.text,
        createdAt: c.createdAt,
      })),
      photoURL: null,
    };

    setIsSubmitting(true);
    setError(null);
    try {
      if (onCreateTask) {
        const created = await onCreateTask(payload);
        if (created === false) return;
      } else {
        const response = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = data?.error || "Failed to create task.";
          setError(message);
          toast.error(message);
          return;
        }
        toast.success("Task created");
      }

      resetForm();
      onClose?.();
    } catch (err) {
      const message = err?.message || "Failed to create task.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const titleId = `${baseId}-modal-title`;
  const errorId = `${baseId}-error`;
  const hasProjects = projects.length > 0;
  const tagLimitReached = tags.length >= MAX_TAGS;
  const commentLimitReached = comments.length >= MAX_COMMENTS;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        if (isSubmitting) e.preventDefault();
      }}
      onClose={handleClose}
      aria-labelledby={titleId}
      className="fixed inset-0 m-0 w-full h-full max-w-none max-h-none p-0 border-0 bg-transparent backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm flex items-end sm:items-center justify-center"
    >
      {/* Backdrop click catcher */}
      <div
        className="absolute inset-0"
        onClick={() => {
          if (!isSubmitting) dialogRef.current?.close();
        }}
        aria-hidden="true"
      />

      {/* Modal card */}
      <div
        className="relative z-10 w-full sm:w-[calc(100%-2rem)] max-w-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl shadow-slate-900/20 dark:shadow-black/40 flex flex-col overflow-hidden"
        style={{ maxHeight: "92vh" }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-200 dark:border-slate-700 bg-gradient-to-br from-violet-50 via-white to-white dark:from-violet-950/20 dark:via-slate-900 dark:to-slate-900">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-md shadow-violet-500/20">
              <Sparkles size={18} strokeWidth={2.5} />
            </div>
            <div>
              <h3
                id={titleId}
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Create Project Task
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Add details, schedule, tags, and initial discussion.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close new task modal"
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col min-h-0"
          noValidate
        >
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
            {error && (
              <div
                id={errorId}
                role="alert"
                className="rounded-lg border border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/30 px-3 py-2.5 text-xs text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            {!hasProjects && (
              <div
                role="status"
                className="rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-200"
              >
                No projects available yet. Create a project first to add tasks.
              </div>
            )}

            {/* ---- Task details ---- */}
            <section>
              <SectionHeading
                icon={<FileText size={13} />}
                title="Task details"
              />
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor={`${baseId}-title`} className={LABEL_CLASS}>
                      Task Title <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      {title.trim().length}/{TASK_TITLE_MAX}
                    </span>
                  </div>
                  <input
                    ref={titleInputRef}
                    id={`${baseId}-title`}
                    type="text"
                    required
                    maxLength={TASK_TITLE_MAX}
                    value={title}
                    aria-invalid={Boolean(error && !title.trim())}
                    aria-describedby={error ? errorId : undefined}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g., Design System Refresh"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${baseId}-description`}
                    className={LABEL_CLASS}
                  >
                    Description
                  </label>
                  <textarea
                    id={`${baseId}-description`}
                    rows={3}
                    maxLength={TASK_DESCRIPTION_MAX}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Outline milestones, deliverables, and review criteria"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-sm focus:border-violet-500 dark:focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:focus:ring-violet-400/25 resize-y transition-colors"
                  />
                </div>
              </div>
            </section>

            {/* ---- Organization ---- */}
            <section>
              <SectionHeading
                icon={<Settings2 size={13} />}
                title="Organization"
              />
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`${baseId}-project`}
                      className={LABEL_CLASS}
                    >
                      Project <span className="text-red-500">*</span>
                    </label>
                    <select
                      id={`${baseId}-project`}
                      value={projectId}
                      disabled={!hasProjects}
                      onChange={(e) => handleProjectChange(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      {!hasProjects && <option value="">No projects</option>}
                      {projects.map((project) => (
                        <option key={project._id} value={String(project._id)}>
                          {project.name || project.title || "Untitled Project"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${baseId}-assignee`}
                      className={LABEL_CLASS}
                    >
                      Assignee
                    </label>
                    <select
                      id={`${baseId}-assignee`}
                      value={assigneeId}
                      disabled={!hasProjects}
                      onChange={(e) => setAssigneeId(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="">Unassigned</option>
                      {projectTeam.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className={LABEL_CLASS}>Status</span>
                    <SegmentControl
                      label="Task status"
                      value={status}
                      onChange={setStatus}
                      options={STATUS_OPTIONS}
                    />
                  </div>
                  <div>
                    <span className={LABEL_CLASS}>Priority</span>
                    <SegmentControl
                      label="Task priority"
                      value={priority}
                      onChange={setPriority}
                      options={PRIORITY_OPTIONS}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor={`${baseId}-due`} className={LABEL_CLASS}>
                    Due Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    id={`${baseId}-due`}
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => {
                      setDueDate(e.target.value);
                      if (error) setError(null);
                    }}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor={`${baseId}-tags`} className={LABEL_CLASS}>
                      Tags
                    </label>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      {tags.length}/{MAX_TAGS}
                    </span>
                  </div>
                  <div
                    className={`flex flex-wrap items-center gap-1.5 min-h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5 shadow-sm transition-colors focus-within:border-violet-500 dark:focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-500/20 dark:focus-within:ring-violet-400/25 ${
                      tagLimitReached ? "opacity-70" : ""
                    }`}
                  >
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-md border border-violet-200 dark:border-violet-800/70 bg-violet-50 dark:bg-violet-950/60 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-300"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          aria-label={`Remove tag ${tag}`}
                          className="hover:text-red-500 transition-colors"
                        >
                          <X size={10} />
                        </button>
                      </span>
                    ))}
                    <input
                      id={`${baseId}-tags`}
                      type="text"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      onPaste={handleTagPaste}
                      onBlur={() => tagDraft.trim() && addTag(tagDraft)}
                      disabled={tagLimitReached}
                      placeholder={
                        tagLimitReached
                          ? "Tag limit reached"
                          : tags.length === 0
                          ? "Add tags (press Enter)"
                          : ""
                      }
                      className="flex-1 min-w-[120px] bg-transparent px-1 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Up to {MAX_TAGS} tags, max {MAX_TAG_LENGTH} characters each.
                  </p>
                </div>
              </div>
            </section>

            {/* ---- Comments ---- */}
            <section>
              <SectionHeading
                icon={<MessageSquare size={13} />}
                title="Comments"
                badge={comments.length}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Add notes or discussion that will be attached to this task.
              </p>

              {comments.length > 0 && (
                <ul
                  className="space-y-2 mb-3"
                  aria-live="polite"
                  aria-label="Task comments"
                >
                  {comments.map((c) => (
                    <li
                      key={c.id}
                      className="group flex items-start gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-2.5"
                    >
                      <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-violet-200 dark:border-violet-800 bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300 text-[10px] font-semibold">
                        A
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words">
                          {c.text}
                        </p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                          {formatTime(c.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeComment(c.id)}
                        aria-label="Remove comment"
                        className="text-slate-400 hover:text-red-500 transition-colors opacity-70 hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 shadow-sm transition-colors focus-within:border-violet-500 dark:focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-500/20 dark:focus-within:ring-violet-400/25">
                <textarea
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      addComment();
                    }
                  }}
                  rows={2}
                  maxLength={MAX_COMMENT_LENGTH}
                  disabled={commentLimitReached}
                  placeholder={
                    commentLimitReached
                      ? "Comment limit reached."
                      : "Write a comment…"
                  }
                  className="w-full resize-none bg-transparent px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
                <div className="flex items-center justify-between px-3 pb-2">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {commentDraft.length}/{MAX_COMMENT_LENGTH} · ⌘/Ctrl+Enter to
                    add
                  </span>
                  <button
                    type="button"
                    onClick={addComment}
                    disabled={!commentDraft.trim() || commentLimitReached}
                    className="inline-flex items-center gap-1 rounded-md border border-violet-600 dark:border-violet-500 bg-violet-600 dark:bg-violet-500 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-violet-700 dark:hover:bg-violet-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Send size={11} />
                    Add comment
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!hasProjects || isSubmitting}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-600 text-white shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Creating..." : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};

export default NewTaskModal;