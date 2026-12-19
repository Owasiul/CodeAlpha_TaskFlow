"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { Modal } from "@heroui/react";
import { Menu, Plus, Search, X } from "lucide-react";
import { toast } from "react-toastify";
import { useSession } from "next-auth/react";
import SideBar from "./SideBar";
import DashboardSidebar from "./DashboardSidebar";
import NotificationBell from "../../Components/NotificationBell";
import { ToggleTheme } from "../../Components/ThemeToggle/Theme";
import UserProfileModal from "../../Components/UserProfileModal";

const DashboardContext = createContext(null);

export const useDashboard = () => {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within DashboardShell");
  }
  return ctx;
};

const ROUTE_LABELS = {
  "/dashboard": "Overview",
  "/dashboard/my-tasks": "My Tasks",
  "/dashboard/board": null,
  "/dashboard/analytics": "Analytics",
  "/dashboard/settings": "Settings",
};

const DashboardShell = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const [isOpen, setIsOpen] = useState(false);
  const [isWide, setIsWide] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [newTaskStatus, setNewTaskStatus] = useState("todo");
  const [showTeamPanel, setShowTeamPanel] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);

  const [showTagInput, setShowTagInput] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [cloudinaryUrl, setCloudinaryUrl] = useState(null);
  const [uploading, setUploading] = useState(false);

  const searchInputRef = useRef(null);
  const userID = session?.user?._id;

  const { data: currentUser } = useQuery({
    queryKey: ["user", userID],
    enabled: !!userID,
    queryFn: async () => {
      const res = await fetch(`/api/auth/users/${userID}`);
      if (!res.ok) return null;
      return res.json();
    },
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["project", userID],
    queryFn: async () => {
      const response = await fetch("/api/project");
      if (!response.ok) {
        toast.warning("Something went wrong");
        return [];
      }
      return response.json();
    },
    enabled: !!userID,
  });

  const selectedProjectId = projects.some(
    (item) => String(item._id) === activeProjectId,
  )
    ? activeProjectId
    : String(projects[0]?._id ?? "");

  const activeProject = projects.find(
    (item) => String(item._id) === selectedProjectId,
  );

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks", selectedProjectId],
    queryFn: async () => {
      const response = await fetch(
        `/api/tasks?projectId=${encodeURIComponent(selectedProjectId)}`,
      );
      if (!response.ok) throw new Error("Failed to fetch tasks");
      return response.json();
    },
    enabled: !!userID && !!selectedProjectId,
  });

  const { data: members = [] } = useQuery({
    queryKey: ["projectMembers", selectedProjectId],
    queryFn: async () => {
      const response = await fetch(
        `/api/projectMembers?projectId=${encodeURIComponent(selectedProjectId)}`,
      );
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!userID && !!selectedProjectId,
  });

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      tags: [],
    },
  });

  const uploadToCloudinary = async (file) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append(
        "upload_preset",
        process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET,
      );

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: "POST", body: formData },
      );
      const data = await res.json();
      if (data.secure_url) {
        setCloudinaryUrl(data.secure_url);
      } else {
        toast.error("Image upload failed. Please try again.");
      }
    } catch (err) {
      console.error("Cloudinary upload error:", err);
      toast.error("Image upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCloudinaryUrl(null);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
    setValue("coverPhoto", file, { shouldValidate: true });

    await uploadToCloudinary(file);
  };

  const formTags = useWatch({ control, name: "tags", defaultValue: [] }) || [];

  const addTag = (e) => {
    if (e.key === "Enter" && tagInput.trim()) {
      e.preventDefault();
      setValue("tags", [...formTags, tagInput.trim()]);
      setTagInput("");
      setShowTagInput(false);
    }
  };

  const removeTag = (index) => {
    setValue(
      "tags",
      formTags.filter((_, i) => i !== index),
    );
  };

  useEffect(() => {
    const updateWidth = () => setIsWide(window.innerWidth >= 768);
    const frame = window.requestAnimationFrame(() => {
      updateWidth();
      setMounted(true);
    });
    window.addEventListener("resize", updateWidth);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateWidth);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleAddTask = async (data) => {
    if (!session?.user?._id) {
      toast.warning("Please login first");
      return;
    }
    if (!selectedProjectId) {
      toast.warning("Create a board before adding tasks");
      return;
    }
    const formData = {
      ...data,
      photoURL: cloudinaryUrl ?? null,
      projectId: selectedProjectId,
      status: newTaskStatus || "todo",
    };
    const result = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });

    const responseData = await result.json();

    if (result.ok) {
      await queryClient.invalidateQueries({
        queryKey: ["tasks", selectedProjectId],
      });
      reset({ tags: [], assigneeId: "" });
      setImagePreview(null);
      setCloudinaryUrl(null);
      toast.success("Task created");
      setIsModalOpen(false);
    } else {
      toast.error(responseData?.error || "Failed to create task");
    }
  };

  const openNewTask = (status = "todo") => {
    setNewTaskStatus(status);
    setIsModalOpen(true);
  };

  const openCreateProject = () => {
    setIsProjectDialogOpen(true);
  };

  const handleStatusChange = async (taskId, nextStatus) => {
    const queryKey = ["tasks", selectedProjectId];
    const previousTasks = queryClient.getQueryData(queryKey);

    queryClient.setQueryData(queryKey, (old = []) =>
      old.map((task) =>
        String(task._id) === String(taskId)
          ? { ...task, status: nextStatus, isComplete: nextStatus === "done" }
          : task,
      ),
    );

    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });

    if (!response.ok) {
      if (previousTasks) {
        queryClient.setQueryData(queryKey, previousTasks);
      }
      toast.error("Failed to update task status");
      return false;
    }

    await queryClient.invalidateQueries({ queryKey });
    return true;
  };

  const handleTaskComplete = async (taskId, isComplete) => {
    await handleStatusChange(taskId, isComplete ? "done" : "todo");
  };

  const handleCreateProject = async (projectData) => {
    const response = await fetch("/api/project", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(projectData),
    });
    const result = await response.json();

    if (!response.ok) {
      toast.error(result?.error || "Failed to create board");
      return false;
    }

    await queryClient.invalidateQueries({ queryKey: ["project", userID] });
    setActiveProjectId(String(result._id));
    router.push("/dashboard/board");
    toast.success("Board created");
    return true;
  };

  const handleProjectSubmit = async (event) => {
    event.preventDefault();
    if (!projectName.trim() || isCreatingProject) return;

    setIsCreatingProject(true);
    try {
      const created = await handleCreateProject({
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

  const handleProjectComplete = async (proj, isComplete) => {
    try {
      const response = await fetch(
        `/api/project/${encodeURIComponent(proj._id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: isComplete ? "completed" : "open",
          }),
        },
      );
      const result = await response.json();

      if (!response.ok) {
        toast.error(result?.error || "Failed to update board status");
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ["project", userID] });
      toast.success(isComplete ? "Board completed" : "Board reopened");
    } catch (error) {
      console.error("Failed to update board status:", error);
      toast.error("Failed to update board status");
    }
  };

  const handleUpdateTask = async (taskId, patch) => {
    const { isComplete: _ignoredIsComplete, ...apiPatch } = patch;
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(apiPatch),
    });
    const data = await response.json();
    if (!response.ok) {
      toast.error(data?.error || "Failed to update task");
      return false;
    }
    await queryClient.invalidateQueries({
      queryKey: ["tasks", selectedProjectId],
    });
    return true;
  };

  const routeLabel =
    Object.hasOwn(ROUTE_LABELS, pathname) && ROUTE_LABELS[pathname] !== null
      ? ROUTE_LABELS[pathname]
      : activeProject?.name || activeProject?.title || "Workspace";

  const showTeamDrawer =
    showTeamPanel && pathname !== "/dashboard" && pathname !== "/dashboard/settings";

  const contextValue = {
    session,
    currentUser,
    projects,
    selectedProjectId,
    setActiveProjectId,
    activeProject,
    tasks,
    members,
    searchQuery,
    setSearchQuery,
    showTeamPanel,
    setShowTeamPanel,
    toggleTeamPanel: () => setShowTeamPanel((prev) => !prev),
    openNewTask,
    openCreateProject,
    handleStatusChange,
    handleTaskComplete,
    handleUpdateTask,
    handleCreateProject,
    handleProjectComplete,
  };

  if (!mounted) {
    return null;
  }

  return (
    <DashboardContext.Provider value={contextValue}>
      <div className="tf-shell flex min-h-screen w-full antialiased">
        {/* Fixed Left Side Navigation */}
        <aside
          className={`fixed left-0 top-0 z-30 h-full w-[240px] transition-transform duration-200 ease-in-out md:translate-x-0 ${
            isOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <SideBar
            isOpen={isOpen}
            setIsOpen={setIsOpen}
            isWide={isWide}
            isModalOpen={isModalOpen}
            setIsModalOpen={setIsModalOpen}
            handleSubmit={handleSubmit}
            handleAddTask={handleAddTask}
            register={register}
            errors={errors}
            handleImageChange={handleImageChange}
            imagePreview={imagePreview}
            cloudinaryUrl={cloudinaryUrl}
            uploading={uploading}
            formTags={formTags}
            removeTag={removeTag}
            addTag={addTag}
            showTagInput={showTagInput}
            setShowTagInput={setShowTagInput}
            setTagInput={setTagInput}
            tagInput={tagInput}
            members={members}
            projects={projects}
            activeProjectId={selectedProjectId}
            onProjectChange={(id) => {
              setActiveProjectId(id);
              if (pathname !== "/dashboard/board") {
                router.push("/dashboard/board");
              }
            }}
            onOpenCreateProject={openCreateProject}
            tasks={tasks}
            session={session}
            currentUser={currentUser}
            onOpenProfileModal={() => setIsProfileModalOpen(true)}
          />
        </aside>

        {/* Mobile Overlay */}
        {isOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/40 md:hidden"
            onClick={() => setIsOpen(false)}
            role="presentation"
          />
        )}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col md:ml-[240px]">
          {/* Sticky Top App Bar */}
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-[var(--tf-border)] bg-[var(--tf-surface)] px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-label={isOpen ? "Close menu" : "Open menu"}
                className="rounded-lg p-1.5 text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-bg)] md:hidden"
              >
                {isOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-2 text-[13px]"
              >
                <button
                  type="button"
                  onClick={() => router.push("/dashboard")}
                  className="text-[var(--tf-ink-soft)] transition-colors hover:text-[var(--tf-ink)]"
                >
                  Dashboard
                </button>
                <span className="text-[var(--tf-outline)]" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-[var(--tf-ink)]">
                  {routeLabel}
                </span>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <div className="relative hidden sm:block">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tf-outline)]"
                />
                <input
                  ref={searchInputRef}
                  id="boardSearch"
                  type="search"
                  aria-label="Search tasks"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search tasks..."
                  className="w-48 rounded-lg border border-[var(--tf-border)] bg-[var(--tf-bg)] py-1.5 pl-9 pr-12 text-[13px] text-[var(--tf-ink)] placeholder:text-[var(--tf-outline)] focus:border-[var(--tf-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--tf-primary)]/20 lg:w-56"
                />
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[var(--tf-border)] bg-[var(--tf-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--tf-outline)]">
                  ⌘K
                </kbd>
              </div>

              <div className="hidden sm:block">
                <ToggleTheme />
              </div>

              <NotificationBell userId={userID} />

              <button
                type="button"
                onClick={() => openNewTask("todo")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tf-primary)] px-3 py-1.5 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[var(--tf-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tf-primary)] focus-visible:ring-offset-2 sm:px-3.5"
              >
                <Plus size={16} aria-hidden="true" />
                <span className="hidden sm:inline">New Task</span>
              </button>
            </div>
          </header>

          {/* Route Page Content + Optional Team & Calendar Drawer */}
          <main className="flex flex-1">
            <div className="flex min-w-0 flex-1 flex-col">{children}</div>

            {showTeamDrawer && (
              <>
                <div
                  className="fixed inset-0 z-30 bg-black/40 xl:hidden"
                  onClick={() => setShowTeamPanel(false)}
                  role="presentation"
                />
                <aside
                  aria-label="Team and Calendar"
                  className="fixed right-0 top-0 z-40 h-full w-80 max-w-[92vw] overflow-y-auto border-l border-[var(--tf-border)] bg-[var(--tf-surface)] p-4 shadow-xl xl:static xl:z-auto xl:h-auto xl:shadow-none"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--tf-ink)]">
                      Team &amp; Calendar
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowTeamPanel(false)}
                      aria-label="Close team panel"
                      className="rounded-lg p-1 text-[var(--tf-ink-soft)] hover:bg-[var(--tf-bg)] hover:text-[var(--tf-ink)]"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <DashboardSidebar projects={projects} session={session} />
                </aside>
              </>
            )}
          </main>
        </div>

        {/* Preserved User Profile Modal */}
        <UserProfileModal
          isOpen={isProfileModalOpen}
          onOpenChange={setIsProfileModalOpen}
          user={currentUser || session?.user}
        />

        {/* Shared Create Board Modal */}
        <Modal
          isOpen={isProjectDialogOpen}
          onOpenChange={setIsProjectDialogOpen}
        >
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
                        htmlFor="global-project-name"
                        className="text-xs font-medium text-gray-700 dark:text-gray-300"
                      >
                        Board Name
                      </label>
                      <input
                        id="global-project-name"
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
                        htmlFor="global-project-description"
                        className="text-xs font-medium text-gray-700 dark:text-gray-300"
                      >
                        Description
                      </label>
                      <textarea
                        id="global-project-description"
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
                        onClick={() => setIsProjectDialogOpen(false)}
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
    </DashboardContext.Provider>
  );
};

export default DashboardShell;
