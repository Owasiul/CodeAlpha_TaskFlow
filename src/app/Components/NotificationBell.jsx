"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  ClipboardCheck,
  FolderOpen,
  MessageCircle,
  Users,
} from "lucide-react";

const NOTIFICATIONS_QUERY_KEY = "notifications";

const notificationCopy = (notification) => {
  const project = notification.projectName || "a project";
  const task = notification.taskTitle || "a task";
  const actor = notification.actorName || "A teammate";

  switch (notification.type) {
    case "task_assigned":
      return {
        title: "You were assigned a task",
        description: `${actor} assigned “${task}”${notification.projectName ? ` in ${project}` : ""}.`,
        Icon: ClipboardCheck,
      };
    case "comment_added":
      return {
        title: "New task comment",
        description: `${actor} commented on “${task}”${notification.projectName ? ` in ${project}` : ""}.`,
        Icon: MessageCircle,
      };
    case "project_invitation":
      return {
        title: "Project invitation",
        description: `${actor} invited you to join “${project}”.`,
        Icon: Users,
      };
    case "task_updated":
      return {
        title: "Task updated",
        description: `${actor} updated “${task}”.`,
        Icon: FolderOpen,
      };
    default:
      return {
        title: "New notification",
        description: "You have an update in TaskFlow.",
        Icon: Bell,
      };
  }
};

const relativeTime = (value) => {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Recently";

  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const units = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.35, "week"],
    [12, "month"],
    [Number.POSITIVE_INFINITY, "year"],
  ];
  let amount = seconds;
  let unit = "second";

  for (const [threshold, nextUnit] of units) {
    unit = nextUnit;
    if (Math.abs(amount) < threshold) break;
    amount /= threshold;
  }

  return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(
    Math.round(amount),
    unit,
  );
};

export default function NotificationBell({ userId }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const queryClient = useQueryClient();
  const router = useRouter();
  const queryKey = [NOTIFICATIONS_QUERY_KEY, userId];

  const {
    data: notifications = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey,
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const response = await fetch("/api/notifications");
      if (!response.ok) throw new Error("Unable to load notifications");
      return response.json();
    },
  });

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.readAt).length,
    [notifications],
  );

  const markReadMutation = useMutation({
    mutationFn: async (payload) => {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Unable to update notifications");
      }
      return response.json();
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey });
      const previousNotifications = queryClient.getQueryData(queryKey);
      const readAt = new Date().toISOString();

      queryClient.setQueryData(queryKey, (current = []) =>
        current.map((notification) =>
          payload.markAll || notification._id === payload.notificationId
            ? { ...notification, readAt }
            : notification,
        ),
      );

      return { previousNotifications };
    },
    onError: (_error, _payload, context) => {
      if (context?.previousNotifications) {
        queryClient.setQueryData(queryKey, context.previousNotifications);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const openNotification = (notification) => {
    if (!notification.readAt) {
      markReadMutation.mutate({ notificationId: notification._id });
    }
    setIsOpen(false);
    router.push("/dashboard");
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-expanded={isOpen}
        aria-controls="notification-panel"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Bell size={20} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          id="notification-panel"
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-3 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Notifications
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {unreadCount === 0
                  ? "You’re all caught up"
                  : `${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}`}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markReadMutation.mutate({ markAll: true })}
                disabled={markReadMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-violet-700 transition hover:bg-violet-50 disabled:opacity-50 dark:text-violet-300 dark:hover:bg-violet-950/50"
              >
                <CheckCheck size={14} aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[min(28rem,70vh)] overflow-y-auto">
            {isLoading ? (
              <div className="space-y-3 p-4" role="status" aria-label="Loading notifications">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="flex gap-3">
                    <div className="h-9 w-9 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800" />
                    <div className="flex-1 space-y-2 py-1">
                      <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                      <div className="h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                    </div>
                  </div>
                ))}
              </div>
            ) : isError ? (
              <div className="p-6 text-center" role="alert">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Couldn’t load notifications
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="mt-2 text-sm font-semibold text-violet-700 hover:underline dark:text-violet-300"
                >
                  Try again
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-6 py-10 text-center" role="status">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  <Bell size={19} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                  Nothing new yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Updates about tasks and projects will show up here.
                </p>
              </div>
            ) : (
              <ul>
                {notifications.map((notification) => {
                  const { title, description, Icon } = notificationCopy(notification);
                  const isUnread = !notification.readAt;

                  return (
                    <li key={notification._id}>
                      <button
                        type="button"
                        onClick={() => openNotification(notification)}
                        className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-b-0 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 dark:border-slate-800 dark:hover:bg-slate-800/70 ${isUnread ? "bg-violet-50/60 dark:bg-violet-950/20" : "bg-white dark:bg-slate-900"}`}
                      >
                        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isUnread ? "bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-200" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              {title}
                            </span>
                            {isUnread && (
                              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-600" aria-label="Unread" />
                            )}
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-300">
                            {description}
                          </span>
                          <span className="mt-1.5 block text-[11px] text-slate-500 dark:text-slate-400">
                            {relativeTime(notification.createdAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {notifications.length > 0 && (
            <div className="border-t border-slate-200 px-4 py-2.5 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  router.push("/dashboard");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
              >
                <Check size={14} aria-hidden="true" />
                Go to dashboard
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
