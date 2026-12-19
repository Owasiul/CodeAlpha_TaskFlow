"use client";

import React, { useMemo } from "react";
import DashboardStats from "../components/DashboardStats";
import { useDashboard } from "../components/DashboardContext";

export default function AnalyticsPage() {
  const { activeProject, tasks } = useDashboard();

  const metrics = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.isComplete || t.status === "done").length;
    const inProgress = tasks.filter(
      (t) => !t.isComplete && t.status === "in_progress",
    ).length;
    const todo = Math.max(0, total - done - inProgress);

    const high = tasks.filter((t) => t.priority?.toLowerCase() === "high").length;
    const medium = tasks.filter(
      (t) => !t.priority || t.priority?.toLowerCase() === "medium",
    ).length;
    const low = tasks.filter((t) => t.priority?.toLowerCase() === "low").length;

    return { total, todo, inProgress, done, high, medium, low };
  }, [tasks]);

  const pct = (value) =>
    metrics.total > 0 ? Math.round((value / metrics.total) * 100) : 0;

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-[var(--tf-border)] bg-[var(--tf-surface)] px-4 py-5 sm:px-6">
        <h1 className="text-[24px] font-bold tracking-tight text-[var(--tf-ink)]">
          Analytics
        </h1>
        <p className="mt-1 text-[13px] text-[var(--tf-ink-soft)]">
          {activeProject
            ? `Task progress and priority breakdown for ${activeProject.name || activeProject.title}.`
            : "Select a board to inspect task analytics."}
        </p>
      </div>

      <div className="space-y-6 p-4 sm:p-6">
        <DashboardStats tasks={tasks} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-[var(--tf-border)] bg-[var(--tf-surface)] p-5">
            <h2 className="mb-4 text-sm font-semibold text-[var(--tf-ink)]">
              Status Distribution
            </h2>
            <div className="space-y-4">
              {[
                {
                  label: "To Do",
                  value: metrics.todo,
                  color: "bg-[var(--tf-outline)]",
                },
                {
                  label: "In Progress",
                  value: metrics.inProgress,
                  color: "bg-[var(--tf-primary)]",
                },
                {
                  label: "Done",
                  value: metrics.done,
                  color: "bg-emerald-500",
                },
              ].map((item) => {
                const percent = pct(item.value);
                return (
                  <div key={item.label}>
                    <div className="mb-1 flex justify-between text-xs font-medium text-[var(--tf-ink-soft)]">
                      <span>{item.label}</span>
                      <span className="tabular-nums">
                        {item.value} ({percent}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--tf-bg)]">
                      <div
                        className={`h-full rounded-full transition-all ${item.color}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-[var(--tf-border)] bg-[var(--tf-surface)] p-5">
            <h2 className="mb-4 text-sm font-semibold text-[var(--tf-ink)]">
              Priority Breakdown
            </h2>
            <div className="space-y-4">
              {[
                {
                  label: "High Priority",
                  value: metrics.high,
                  color: "bg-rose-500",
                },
                {
                  label: "Medium Priority",
                  value: metrics.medium,
                  color: "bg-amber-500",
                },
                {
                  label: "Low Priority",
                  value: metrics.low,
                  color: "bg-sky-500",
                },
              ].map((item) => {
                const percent = pct(item.value);
                return (
                  <div key={item.label}>
                    <div className="mb-1 flex justify-between text-xs font-medium text-[var(--tf-ink-soft)]">
                      <span>{item.label}</span>
                      <span className="tabular-nums">
                        {item.value} ({percent}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--tf-bg)]">
                      <div
                        className={`h-full rounded-full transition-all ${item.color}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
