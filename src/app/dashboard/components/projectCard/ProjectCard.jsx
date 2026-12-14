"use client";
import { Button, Card, Chip } from "@heroui/react";
import { FileText, FolderKanban, X } from "lucide-react";
import { useId, useRef } from "react";
import ProjectDescription from "./projectDescription";

const ProjectCard = ({ project, isActive = false, onSelect }) => {
  const name = project.name || project.title || "Untitled Project";
  const description = project.description?.trim();
  const modalRef = useRef(null);
  const modalHeadingId = useId();

  const selectProject = () => {
    onSelect?.();
  };

  const openDetailsModal = () => {
    selectProject();
    if (modalRef.current && !modalRef.current.open) {
      modalRef.current.showModal();
    }
  };

  const closeDetailsModal = () => {
    if (modalRef.current?.open) {
      modalRef.current.close();
    }
  };

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        onClick={selectProject}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectProject();
          }
        }}
        className={`w-full p-5 cursor-pointer rounded-2xl border transition-all duration-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
          isActive
            ? "border-[#3525cd] ring-2 ring-[#c3c0ff]/50 bg-[#e2dfff]/60 dark:ring-[#4f46e5]/50 dark:bg-[#343c4e]"
            : "border-default-100 bg-surface"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="p-2.5 rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-900/40 dark:text-violet-300">
            <FolderKanban size={20} />
          </div>
          {isActive && (
            <Chip
              size="sm"
              variant="flat"
              color="secondary"
              className="text-[10px] font-semibold uppercase tracking-wider"
            >
              Active
            </Chip>
          )}
        </div>

        <h3 className="mt-4 text-base font-semibold text-gray-900 dark:text-white line-clamp-1">
          {name}
        </h3>

        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2 min-h-8">
          {description || "No description"}
        </p>

        <div className="mt-4 pt-3 border-t border-default-100/80 flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
            {isActive ? "Showing tasks below" : "Project details"}
          </span>

          <Button
            size="sm"
            variant="flat"
            color="secondary"
            onPress={openDetailsModal}
            aria-haspopup="dialog"
            startContent={<FileText size={14} />}
            className="font-medium"
          >
            View description
          </Button>
        </div>
      </Card>

      <dialog
        ref={modalRef}
        aria-labelledby={modalHeadingId}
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

          <ProjectDescription project={project} headingId={modalHeadingId} />
        </div>

        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close project details backdrop">close</button>
        </form>
      </dialog>
    </>
  );
};

export default ProjectCard;
