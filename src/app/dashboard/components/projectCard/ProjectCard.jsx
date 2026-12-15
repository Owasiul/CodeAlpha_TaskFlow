"use client";
import { Button, Card } from "@heroui/react";
import {
  Check,
  Circle,
  CircleCheck,
  FileText,
  FolderKanban,
  X,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import ProjectDescription from "./projectDescription";

const PILL_BASE =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset";

const ACTIVE_PILL =
  "bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30";

// State is always icon + text, never colour alone.
const STATUS = {
  completed: {
    label: "Completed",
    Icon: CircleCheck,
    pill: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  },
  open: {
    label: "Open",
    Icon: Circle,
    pill: "bg-slate-100 text-slate-600 ring-slate-500/10 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40",
  },
};

const CARD_STYLES = {
  active:
    "border-indigo-600 bg-indigo-50/70 shadow-sm shadow-indigo-600/10 dark:border-indigo-400 dark:bg-indigo-500/10",
  completed:
    "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20",
  idle: "border-default-100 bg-surface hover:border-default-300",
};

const ICON_STYLES = {
  completed:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  active: "bg-indigo-600 text-white dark:bg-indigo-500",
  idle: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
};

const TITLE_STYLES = {
  completed: "text-slate-700 dark:text-slate-300",
  default: "text-slate-900 dark:text-white",
};

const TOGGLE_STYLES = {
  done: "border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 hover:bg-emerald-700",
  todo: "border-slate-500 bg-transparent text-transparent hover:border-emerald-600 hover:text-emerald-600/60 dark:border-slate-400",
};

const ProjectCard = ({
  project,
  isActive = false,
  isCompleted,
  onSelect,
  onToggleComplete,
}) => {
  const name = project.name || project.title || "Untitled Project";
  const description = project.description?.trim();
  const completed =
    isCompleted ?? (project.status === "completed" || Boolean(project.isCompleted));

  const modalRef = useRef(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const titleId = useId();
  const modalHeadingId = useId();

  const status = completed ? STATUS.completed : STATUS.open;
  const StatusIcon = status.Icon;
  const cardStyle = isActive
    ? CARD_STYLES.active
    : completed
      ? CARD_STYLES.completed
      : CARD_STYLES.idle;
  const iconStyle = completed
    ? ICON_STYLES.completed
    : isActive
      ? ICON_STYLES.active
      : ICON_STYLES.idle;

  const selectProject = () => {
    onSelect?.();
  };

  const openDetailsModal = () => {
    selectProject();
    setDetailsOpen(true);
    if (modalRef.current && !modalRef.current.open) {
      modalRef.current.showModal();
    }
  };

  const closeDetailsModal = () => {
    if (modalRef.current?.open) {
      modalRef.current.close();
    }
  };

  const handleToggleComplete = () => {
    onToggleComplete?.(project, !completed);
  };

  return (
    <>
      <Card
        role="group"
        aria-labelledby={titleId}
        className={`relative w-full overflow-hidden rounded-2xl border p-5 transition-[background-color,border-color,box-shadow] duration-200 hover:shadow-md motion-reduce:transition-none ${cardStyle}`}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1 bg-indigo-600 dark:bg-indigo-400"
          />
        )}

        <div className="flex items-start justify-between gap-3">
          <div
            className={`grid h-11 w-11 place-items-center rounded-xl transition-colors duration-200 ${iconStyle}`}
          >
            <FolderKanban size={22} aria-hidden="true" />
          </div>

          <div className="flex items-center gap-2">
            {isActive && (
              <span className={`${PILL_BASE} ${ACTIVE_PILL}`}>
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400"
                />
                Active
              </span>
            )}

            {/* Rounded tick: a real checkbox, visually hidden, styled via its sibling */}
            <label
              title={completed ? "Completed" : "Mark as complete"}
              className="relative z-10 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={completed}
                onChange={handleToggleComplete}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`grid h-9 w-9 place-items-center rounded-full border-2 transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-transparent ${
                  completed ? TOGGLE_STYLES.done : TOGGLE_STYLES.todo
                }`}
              >
                <Check size={18} strokeWidth={3} />
              </span>
              <span className="sr-only">Mark {name} as complete</span>
            </label>
          </div>
        </div>

        <h3 id={titleId} className="mt-4 text-base font-semibold leading-snug">
          <button
            type="button"
            onClick={selectProject}
            aria-pressed={isActive}
            className={`block w-full cursor-pointer truncate text-left focus:outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-indigo-500 dark:focus-visible:after:ring-indigo-300 ${
              completed ? TITLE_STYLES.completed : TITLE_STYLES.default
            }`}
          >
            {name}
          </button>
        </h3>

        <p
          className={`mt-1.5 min-h-12 text-sm leading-6 line-clamp-2 ${
            description
              ? "text-slate-600 dark:text-slate-400"
              : "italic text-slate-500 dark:text-slate-400"
          }`}
        >
          {description || "No description"}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-default-100 pt-4">
          <span className={`${PILL_BASE} ${status.pill}`}>
            <StatusIcon size={12} aria-hidden="true" />
            {status.label}
          </span>

          <Button
            size="sm"
            variant="flat"
            color="secondary"
            onPress={openDetailsModal}
            aria-haspopup="dialog"
            startContent={<FileText size={14} />}
            className="relative z-10 font-medium"
          >
            View description
          </Button>
        </div>
      </Card>

      <dialog
        ref={modalRef}
        aria-labelledby={modalHeadingId}
        onClose={() => setDetailsOpen(false)}
        className="modal modal-bottom sm:modal-middle"
      >
        <div className="modal-box max-w-xl w-full rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <button
            type="button"
            onClick={closeDetailsModal}
            aria-label="Close project details"
            className="btn btn-sm btn-circle btn-ghost absolute right-4 top-4 z-10"
          >
            <X size={16} />
          </button>

          {/* Mounted only while open, so a long list doesn't render every description up front */}
          {detailsOpen && (
            <ProjectDescription project={project} headingId={modalHeadingId} />
          )}
        </div>

        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close project details backdrop">close</button>
        </form>
      </dialog>
    </>
  );
};

export default ProjectCard;
