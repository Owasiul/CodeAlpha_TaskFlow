"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Modal } from "@heroui/react";
import {
  BarChart3,
  Calendar,
  CheckSquare,
  ChevronsUpDown,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  Plus,
  Settings,
} from "lucide-react";

const BOARD_DOT_COLORS = [
  "bg-[var(--tf-primary)]",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-sky-500",
  "bg-rose-500",
];

const SideBar = ({
  isOpen,
  setIsOpen,
  isWide,
  isModalOpen,
  setIsModalOpen,
  handleSubmit,
  handleAddTask,
  register,
  errors,
  handleImageChange,
  imagePreview,
  cloudinaryUrl,
  uploading,
  formTags,
  removeTag,
  addTag,
  showTagInput,
  setShowTagInput,
  setTagInput,
  tagInput,
  members = [],
  projects = [],
  activeProjectId = "",
  onProjectChange,
  onOpenCreateProject,
  tasks = [],
  session,
  currentUser,
  onOpenProfileModal,
}) => {
  const pathname = usePathname();
  const assignableMembers = members.filter(
    (member) => !member.state || member.state === "accepted",
  );

  const userId = session?.user?._id ? String(session.user._id) : "";
  const myTaskCount = userId
    ? tasks.filter((task) => String(task.assigneeId || "") === userId).length
    : tasks.length;

  const displayUser = currentUser || session?.user;
  const currentUserName = displayUser?.name || displayUser?.email || "User";
  const currentUserEmail = displayUser?.email || "Workspace Member";
  const currentUserPhoto = displayUser?.photoURL || displayUser?.image || null;
  const currentUserInitial = currentUserName.charAt(0).toUpperCase();

  const navItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    {
      href: "/dashboard/my-tasks",
      icon: ListChecks,
      label: "My Tasks",
      badge: myTaskCount,
    },
    { href: "/dashboard/analytics", icon: BarChart3, label: "Analytics" },
    { href: "/dashboard/settings", icon: Settings, label: "Settings" },
  ];

  const isNavActive = (href) => pathname === href;

  const shouldShowSidebar = isOpen || isWide;

  return (
    <div className="h-full">
      {/* Clay sidebar navigation */}
      <div
        className={`clay-sm flex h-full flex-col border-r border-[var(--clay-line)] px-3 py-5 text-[var(--clay-ink)] ${
          shouldShowSidebar ? "flex" : "hidden lg:flex"
        }`}
      >
        {/* Brand */}
        <Link
          href="/"
          className="text-3xl text-violet-800 dark:text-pink-400 font-bold sm2md mb-3"
        >
          TaskFlow
        </Link>
        {/* Primary Nav & Boards */}
        <nav
          aria-label="Sidebar navigation"
          className="flex flex-1 flex-col gap-1 overflow-y-auto text-[13px] font-medium"
        >
          {navItems.map((item) => {
            const active = isNavActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (!isWide) setIsOpen?.(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--clay-accent)] ${
                  active
                    ? "clay-btn-primary text-white"
                    : "clay-nav-item text-[var(--clay-ink-soft)] hover:text-[var(--clay-ink)]"
                }`}
              >
                <Icon size={18} aria-hidden="true" className="shrink-0" />
                <span className="truncate">{item.label}</span>
                {typeof item.badge === "number" && (
                  <span
                    className={`ml-auto rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      active
                        ? "rounded-full bg-white/20 text-white"
                        : "clay-inset-sm text-[var(--clay-ink-soft)]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          {/* Boards Section */}
          <div className="mb-1.5 mt-6 flex items-center justify-between px-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--clay-ink-faint)]">
              Boards
            </span>
            <button
              type="button"
              onClick={() => onOpenCreateProject?.()}
              aria-label="Create new board"
              className="clay-nav-item rounded-lg p-1 text-[var(--clay-ink-faint)] transition-all hover:text-[var(--clay-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--clay-accent)]"
            >
              <Plus size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-0.5">
            {projects.length === 0 ? (
              <button
                type="button"
                onClick={() => onOpenCreateProject?.()}
                className="clay-nav-item flex items-center gap-2 rounded-xl px-3 py-1.5 text-left text-xs text-[var(--clay-ink-faint)] transition-all hover:text-[var(--clay-ink)]"
              >
                <Plus size={13} aria-hidden="true" />
                <span>Create first board</span>
              </button>
            ) : (
              projects.map((proj, index) => {
                const isActive = String(proj._id) === String(activeProjectId);
                const dotColor =
                  BOARD_DOT_COLORS[index % BOARD_DOT_COLORS.length];
                return (
                  <button
                    key={proj._id}
                    type="button"
                    onClick={() => {
                      onProjectChange?.(String(proj._id));
                      if (!isWide) setIsOpen?.(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--clay-accent)] ${
                      isActive
                        ? "clay-inset-sm font-semibold text-[var(--clay-ink)]"
                        : "clay-nav-item text-[var(--clay-ink-soft)] hover:text-[var(--clay-ink)]"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {proj.name || proj.title || "Untitled Board"}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </nav>

        {/* Bottom Help & User Profile Modal Trigger */}
        <div className="mt-auto flex flex-col gap-1 border-t border-[var(--clay-line)] pt-4 text-[13px] font-medium">
          <Link
            href="/about"
            className="clay-nav-item flex items-center gap-3 rounded-xl px-3 py-2 text-[var(--clay-ink-soft)] transition-all hover:text-[var(--clay-ink)]"
          >
            <HelpCircle size={18} aria-hidden="true" />
            <span>Help Center</span>
          </Link>

          <button
            type="button"
            onClick={() => onOpenProfileModal?.()}
            aria-label="Open user profile menu"
            className="clay-nav-item mt-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--clay-accent)]"
          >
            <div className="clay-tile-soft flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-[12px] font-semibold">
              {currentUserPhoto ? (
                <Image
                  width={32}
                  height={32}
                  unoptimized
                  src={currentUserPhoto}
                  alt={currentUserName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{currentUserInitial}</span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] font-semibold text-[var(--clay-ink)]">
                {currentUserName}
              </span>
              <span className="truncate text-[11px] text-[var(--clay-ink-soft)]">
                {currentUserEmail}
              </span>
            </div>
            <ChevronsUpDown
              size={15}
              aria-hidden="true"
              className="ml-auto shrink-0 text-[var(--clay-ink-faint)]"
            />
          </button>
        </div>
      </div>

      {/* Controlled Create Task Modal */}
      <Modal isOpen={isModalOpen} onOpenChange={setIsModalOpen}>
        <Modal.Backdrop>
          <Modal.Container size="lg" scrollBehavior="inside">
            <Modal.Dialog aria-label="task-modal-title">
              <Modal.CloseTrigger />

              <Modal.Header
                id="task-modal-title"
                className="flex flex-col gap-1 border-b border-slate-200 dark:border-slate-700"
              >
                Create New Task
              </Modal.Header>

              <Modal.Body className="space-y-5 p-4">
                <form
                  onSubmit={handleSubmit(handleAddTask)}
                  className="space-y-5"
                  id="task-form"
                >
                  {/* Task Title */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="new-task-title"
                      className="text-sm font-medium text-gray-700 dark:text-gray-300"
                    >
                      Task Title
                    </label>
                    <input
                      id="new-task-title"
                      type="text"
                      placeholder="e.g., Design System Refresh"
                      className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:placeholder-gray-500"
                      {...register("title", {
                        required: "Title is required",
                      })}
                    />
                    {errors.title && (
                      <p role="alert" className="text-xs text-red-600">
                        {errors.title.message}
                      </p>
                    )}
                  </div>

                  {/* Description */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="new-task-desc"
                      className="text-sm font-medium text-gray-700 dark:text-gray-300"
                    >
                      Description
                    </label>
                    <textarea
                      id="new-task-desc"
                      placeholder="Add more details about this task..."
                      className="h-20 resize-none rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:placeholder-gray-500"
                      {...register("description")}
                    />
                  </div>

                  {/* Due Date & Priority */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="new-task-due"
                        className="text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        Due Date
                      </label>
                      <input
                        id="new-task-due"
                        type="date"
                        className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                        {...register("dueDate", {
                          required: "Date is required",
                        })}
                      />
                      {errors.dueDate && (
                        <p role="alert" className="text-xs text-red-600">
                          {errors.dueDate.message}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="new-task-priority"
                        className="text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        Priority
                      </label>
                      <select
                        id="new-task-priority"
                        className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                        {...register("priority")}
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                  </div>

                  {/* Assignee */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="new-task-assignee"
                      className="text-sm font-medium text-gray-700 dark:text-gray-300"
                    >
                      Assignee
                    </label>
                    <select
                      id="new-task-assignee"
                      className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                      {...register("assigneeId")}
                    >
                      <option value="">Unassigned</option>
                      {assignableMembers.map((member) => (
                        <option key={member.userId} value={member.userId}>
                          {member.user?.name ||
                            member.user?.email ||
                            "Project member"}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Only accepted project members can be assigned.
                    </p>
                  </div>

                  {/* Cover Photo */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Cover Photo
                    </span>

                    <div className="relative cursor-pointer overflow-hidden rounded-lg border-2 border-dashed border-gray-300 transition-colors hover:border-indigo-500 dark:border-gray-600">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="hidden"
                        id="cover-photo"
                      />

                      {imagePreview ? (
                        <label
                          htmlFor="cover-photo"
                          className="block cursor-pointer"
                        >
                          <Image
                            src={imagePreview}
                            alt="Cover preview"
                            width={640}
                            height={256}
                            className="h-40 w-full object-cover"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity hover:opacity-100">
                            <span className="text-sm font-medium text-white">
                              {uploading ? "Uploading..." : "Change Photo"}
                            </span>
                          </div>
                        </label>
                      ) : (
                        <label
                          htmlFor="cover-photo"
                          className="flex cursor-pointer flex-col items-center gap-2 p-6"
                        >
                          {uploading ? (
                            <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
                          ) : (
                            <Plus size={24} className="text-gray-400" />
                          )}
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {uploading
                              ? "Uploading..."
                              : "Click to upload cover photo"}
                          </p>
                        </label>
                      )}
                    </div>

                    {cloudinaryUrl && (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400">
                        Image uploaded successfully
                      </p>
                    )}
                  </div>

                  {/* Tags */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Tags
                    </span>

                    <div className="flex min-h-10 flex-wrap gap-2 rounded-lg border border-gray-300 bg-white p-2.5 dark:border-gray-600 dark:bg-gray-800">
                      {formTags.map((tag, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200"
                        >
                          {tag}
                          <button
                            type="button"
                            onClick={() => removeTag(i)}
                            className="font-bold hover:text-indigo-900 dark:hover:text-white"
                            aria-label={`Remove tag: ${tag}`}
                          >
                            ×
                          </button>
                        </span>
                      ))}

                      {showTagInput ? (
                        <input
                          autoFocus
                          type="text"
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={addTag}
                          onBlur={() => setShowTagInput(false)}
                          placeholder="Type and press Enter"
                          className="min-w-32 flex-1 bg-transparent text-sm outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowTagInput(true)}
                          className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          + Add Tag
                        </button>
                      )}
                    </div>

                    {errors.tags && (
                      <p role="alert" className="text-xs text-red-600">
                        {errors.tags.message}
                      </p>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="flex justify-end gap-2.5 border-t border-gray-200 pt-4 dark:border-gray-700">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-600 dark:bg-purple-600 px-5 py-2 text-sm font-medium text-white transition-colors "
                    >
                      Create Task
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

export default SideBar;
