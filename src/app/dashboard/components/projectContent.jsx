"use client";
import React, { useState } from "react";
import { Button, Modal } from "@heroui/react";
import { Plus } from "lucide-react";
import TaskCard from "./TaskCard/TaskCard";
import ProjectCard from "./projectCard/ProjectCard";
import Masonry from "react-masonry-css";

const TaskContent = ({
  projects = [],
  activeProjectId,
  onProjectChange,
  onCreateProject,
  onProjectComplete,
  tasks = [],
  onCompleteChange,
  members = [],
}) => {
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const breakpointColumnsObj = {
    default: 3,
    1100: 3,
    700: 2,
    500: 1,
  };

  const activeProject = projects.find(
    (project) => String(project._id) === String(activeProjectId),
  );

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
        setIsProjectDialogOpen(false);
      }
    } finally {
      setIsCreatingProject(false);
    }
  };

  return (
    <div>
      {/* Projects header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-[#141b2b] dark:text-[#edf0ff]">
            Active Projects
          </h2>
          <p className="text-sm text-[#777587] dark:text-[#b7bfd2] mt-0.5">
            Manage and track your ongoing projects.
          </p>
        </div>
        <Button
          onPress={() => setIsProjectDialogOpen(true)}
          className="self-start sm:self-auto flex items-center gap-2 bg-[#3525cd] hover:bg-[#4f46e5] text-white px-4 py-2.5 rounded-xl font-medium transition-colors"
        >
          <Plus size={16} />
          Create Project
        </Button>
      </div>

      {/* Projects grid */}
      {projects.length === 0 ? (
        <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
            You don&apos;t have any projects yet.
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Create a project to start adding and assigning tasks.
          </p>
          <Button
            onPress={() => setIsProjectDialogOpen(true)}
            className="mt-4 inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-xl text-sm font-medium"
          >
            <Plus size={16} />
            Create your first project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {projects.map((project) => (
            <ProjectCard
              key={project._id}
              project={project}
              isActive={String(project._id) === String(activeProjectId)}
              onSelect={() => onProjectChange(String(project._id))}
              onToggleComplete={onProjectComplete}
            />
          ))}

          <button
            type="button"
            onClick={() => setIsProjectDialogOpen(true)}
            className="min-h-36 w-full flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
          >
            <span className="p-2.5 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-300">
              <Plus size={18} />
            </span>
            <span className="text-sm font-semibold">New Project</span>
            <span className="text-xs">Start from scratch</span>
          </button>
        </div>
      )}

      {/* Tasks header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-10 mb-5">
        <div>
          <h2 className="text-2xl font-bold text-[#141b2b] dark:text-[#edf0ff]">
            Tasks
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {activeProject
              ? `Tasks in ${activeProject.name || activeProject.title || "project"}`
              : "Select a project to see its tasks."}
          </p>
        </div>

        {projects.length > 0 && (
          <select
            aria-label="Select project"
            value={activeProjectId ?? ""}
            onChange={(event) => onProjectChange(event.target.value)}
            className="self-start sm:self-auto px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            {projects.map((project) => (
              <option key={project._id} value={String(project._id)}>
                {project.name || project.title || "Untitled Project"}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Tasks grid */}
      {!activeProjectId ? (
        <div className="border border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-8 text-center text-sm text-gray-500 dark:text-gray-400">
          Create or select a project to view its tasks.
        </div>
      ) : tasks.length === 0 ? (
        <div className="border border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
            No tasks in this project yet.
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Use the &quot;New Task&quot; button in the sidebar to add one.
          </p>
        </div>
      ) : (
        <Masonry
          breakpointCols={breakpointColumnsObj}
          className="flex w-auto -ml-5"
          columnClassName="pl-5 bg-clip-padding flex flex-col gap-5"
        >
          {tasks.map((task) => (
            <TaskCard
              key={task._id}
              job={task}
              members={members}
              onCompleteChange={onCompleteChange}
            />
          ))}
        </Masonry>
      )}

      {/* Create project modal */}
      <Modal isOpen={isProjectDialogOpen} onOpenChange={setIsProjectDialogOpen}>
        <Modal.Backdrop>
          <Modal.Container size="sm">
            <Modal.Dialog aria-label="Create project">
              <Modal.CloseTrigger />
              <Modal.Header className="border-b border-gray-200 dark:border-gray-700">
                Create New Project
              </Modal.Header>
              <Modal.Body className="p-4">
                <form onSubmit={handleProjectSubmit} className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="project-name"
                      className="text-xs font-medium text-gray-700 dark:text-gray-300"
                    >
                      Project Name
                    </label>
                    <input
                      id="project-name"
                      type="text"
                      required
                      maxLength={100}
                      value={projectName}
                      onChange={(event) => setProjectName(event.target.value)}
                      placeholder="e.g., Website Redesign"
                      className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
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
                      placeholder="What is this project about?"
                      className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsProjectDialogOpen(false)}
                      className="px-4 py-2 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isCreatingProject || !projectName.trim()}
                      className="px-4 py-2 text-xs font-medium bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-lg"
                    >
                      {isCreatingProject ? "Creating..." : "Create Project"}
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
