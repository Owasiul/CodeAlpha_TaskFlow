"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Trash2 } from "lucide-react";

const memberUserId = (member) => String(member?.userId || member?.user?._id || "");

const memberDisplayName = (member) =>
  member?.user?.name || member?.user?.email || member?.name || member?.email || null;

const formatCommentTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const AVATAR_TONES = ["violet", "blue", "green", "amber", "rose"];

const toneFor = (value = "") => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 9973;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
};

const TaskComments = ({ taskId, members = [], enabled = false }) => {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const userId = session?.user?._id ? String(session.user._id) : "";
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    data: comments = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["comments", taskId],
    enabled: enabled && !!taskId,
    queryFn: async () => {
      const response = await fetch(`/api/comments?taskId=${encodeURIComponent(taskId)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Failed to load comments");
      return data;
    },
  });

  const currentMember = members.find((member) => memberUserId(member) === userId);
  const canModerate = currentMember?.role === "owner" || currentMember?.role === "admin";

  const authorName = (authorId) => {
    const member = members.find((item) => memberUserId(item) === String(authorId));
    if (member) return memberDisplayName(member) || "Member";
    if (String(authorId) === userId) return session?.user?.name || "You";
    return "Member";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, body }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || "Failed to add comment");
        return;
      }
      setDraft("");
      await queryClient.invalidateQueries({ queryKey: ["comments", taskId] });
    } catch {
      setError("Failed to add comment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId) => {
    setError(null);
    try {
      const response = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || "Failed to delete comment");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["comments", taskId] });
    } catch {
      setError("Failed to delete comment");
    }
  };

  return (
    <section className="space-y-3.5" aria-labelledby={`comments-heading-${taskId}`}>
      <div className="flex items-center gap-2">
        <span className="clay-tile-soft h-7 w-7 rounded-xl" aria-hidden="true">
          <MessageSquare size={14} />
        </span>
        <h4
          id={`comments-heading-${taskId}`}
          className="text-[11px] font-extrabold uppercase tracking-wider text-ink-faint"
        >
          Comments {comments.length > 0 ? `(${comments.length})` : ""}
        </h4>
      </div>

      {isLoading ? (
        <p className="clay-inset-sm rounded-2xl px-3.5 py-3 text-sm text-ink-faint">
          Loading comments...
        </p>
      ) : isError ? (
        <p role="alert" className="clay-alert clay-alert-error">
          Comments could not be loaded.
        </p>
      ) : comments.length === 0 ? (
        <p className="clay-inset-sm rounded-2xl px-3.5 py-3 text-sm text-ink-faint">
          No comments yet.
        </p>
      ) : (
        <ul className="clay-scroll max-h-56 space-y-2.5 overflow-y-auto pr-1">
          {comments.map((comment) => {
            const name = authorName(comment.authorId);
            const canDelete = canModerate || String(comment.authorId) === userId;
            return (
              <li key={comment._id} className="group flex items-start gap-2.5">
                <div
                  className="clay-avatar h-7 w-7 text-[10px]"
                  data-tone={toneFor(String(comment.authorId))}
                  aria-hidden="true"
                >
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="clay-sm min-w-0 flex-1 rounded-2xl px-3.5 py-2.5">
                  <div className="flex items-baseline gap-2">
                    <p className="truncate text-xs font-extrabold text-ink">{name}</p>
                    <time
                      className="shrink-0 text-[10px] font-bold tabular-nums text-ink-faint"
                      dateTime={comment.createdAt}
                    >
                      {formatCommentTime(comment.createdAt)}
                    </time>
                  </div>
                  <p className="mt-0.5 whitespace-pre-line break-words text-[13px] leading-relaxed text-ink-soft">
                    {comment.body}
                  </p>
                </div>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDelete(comment._id)}
                    aria-label={`Delete comment by ${name}`}
                    className="clay-icon-btn clay-icon-btn-sm mt-0.5 shrink-0 hover:text-[color:var(--clay-danger)]"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="space-y-2">
        <label
          htmlFor={`comment-body-${taskId}`}
          className="block text-xs font-extrabold text-ink-soft"
        >
          Add a comment
        </label>
        <textarea
          id={`comment-body-${taskId}`}
          value={draft}
          maxLength={2000}
          rows={3}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Write a note for the assignee"
          className="clay-textarea"
        />
        {error && (
          <p role="alert" className="clay-alert clay-alert-error text-xs">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !draft.trim()}
            className="clay-btn clay-btn-sm clay-btn-primary"
          >
            {submitting ? "Posting..." : "Post comment"}
          </button>
        </div>
      </form>
    </section>
  );
};

export default TaskComments;