"use client";

import React from "react";
import { CheckCircle2, Plus } from "lucide-react";
import TeamMembers from "../components/TeamMembers";
import { useDashboard } from "../components/DashboardContext";

export default function SettingsPage() {
  const {
    session,
    projects,
    activeProject,
    openCreateProject,
    handleProjectComplete,
  } = useDashboard();

  const isProjectCompleted = activeProject?.status === "completed";

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-[var(--tf-border)] bg-[var(--tf-surface)] px-4 py-5 sm:px-6">
        <h1 className="text-[24px] font-bold tracking-tight text-[var(--tf-ink)]">
          Settings
        </h1>
        <p className="mt-1 text-[13px] text-[var(--tf-ink-soft)]">
          Manage your active board status and team member invitations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[var(--tf-border)] bg-[var(--tf-surface)] p-5">
          <h2 className="text-sm font-semibold text-[var(--tf-ink)]">
            Active Board Status
          </h2>
          <p className="mt-1 text-xs text-[var(--tf-ink-soft)]">
            {activeProject
              ? `Manage "${activeProject.name || activeProject.title}"`
              : "Select or create a board first."}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {activeProject && (
              <button
                type="button"
                onClick={() =>
                  handleProjectComplete(activeProject, !isProjectCompleted)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tf-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--tf-primary-hover)]"
              >
                <CheckCircle2 size={14} />
                {isProjectCompleted ? "Reopen Board" : "Mark Board Completed"}
              </button>
            )}

            <button
              type="button"
              onClick={openCreateProject}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tf-border)] px-3.5 py-2 text-xs font-semibold text-[var(--tf-ink-soft)] transition-colors hover:bg-[var(--tf-bg)]"
            >
              <Plus size={14} />
              New Board
            </button>
          </div>
        </section>

        <TeamMembers projects={projects} session={session} />
      </div>
    </div>
  );
}
