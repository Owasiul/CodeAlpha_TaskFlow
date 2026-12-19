"use client";

import React from "react";
import { useRouter } from "next/navigation";
import TaskContent from "./components/projectContent";
import { useDashboard } from "./components/DashboardContext";

export default function DashboardOverviewPage() {
  const router = useRouter();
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
      onProjectChange={(id) => {
        setActiveProjectId(id);
        router.push("/dashboard/board");
      }}
      onCreateProject={handleCreateProject}
      onProjectComplete={handleProjectComplete}
      tasks={tasks}
      onCompleteChange={handleTaskComplete}
      onStatusChange={handleStatusChange}
      onUpdateTask={handleUpdateTask}
      members={members}
      activeView="overview"
      onViewChange={(view) => {
        if (view === "board") router.push("/dashboard/board");
        else if (view === "analytics") router.push("/dashboard/analytics");
        else if (view === "settings") router.push("/dashboard/settings");
        else router.push("/dashboard");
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
