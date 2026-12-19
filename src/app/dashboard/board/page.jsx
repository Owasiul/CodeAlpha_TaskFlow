"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import TaskContent from "../components/projectContent";
import { useDashboard } from "../components/DashboardContext";

export default function BoardPage() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState("board");
  const {
    session,
    projects,
    selectedProjectId,
    setActiveProjectId,
    tasks,
    members,
    searchQuery,
    openNewTask,
    openCreateProject,
    toggleTeamPanel,
    handleCreateProject,
    handleProjectComplete,
    handleStatusChange,
    handleTaskComplete,
    handleUpdateTask,
  } = useDashboard();

  return (
    <TaskContent
      session={session}
      projects={projects}
      activeProjectId={selectedProjectId}
      onProjectChange={setActiveProjectId}
      onCreateProject={handleCreateProject}
      onProjectComplete={handleProjectComplete}
      tasks={tasks}
      onCompleteChange={handleTaskComplete}
      onStatusChange={handleStatusChange}
      onUpdateTask={handleUpdateTask}
      members={members}
      activeView={viewMode}
      onViewChange={(view) => {
        if (view === "board" || view === "list" || view === "timeline") {
          setViewMode(view);
        } else if (view === "overview") {
          router.push("/dashboard");
        } else if (view === "calendar") {
          router.push("/dashboard/calendar");
        } else if (view === "analytics") {
          router.push("/dashboard/analytics");
        } else if (view === "settings") {
          router.push("/dashboard/settings");
        }
      }}
      onOpenNewTask={openNewTask}
      onProjectDialogOpenChange={(open) => {
        if (open) openCreateProject();
      }}
      onToggleTeamPanel={toggleTeamPanel}
      searchQuery={searchQuery}
    />
  );
}
