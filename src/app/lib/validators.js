// BACKEND VALIDATION MODULE
// These helpers are used by API route handlers to validate and normalize
// request bodies before authentication, authorization, or database work.
// This file does not access the database or network directly.

// Backend request-body shape guard.
const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

// Backend field validators for values accepted by the API.
function isValidDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function isValidHttpsUrl(value) {
  if (typeof value !== "string" || value.length > 2048) {
    return false;
  }

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

// Backend validator for task creation requests (for example, POST /api/tasks).
export function validateTaskBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    body.description === undefined
      ? ""
      : typeof body.description === "string"
        ? body.description.trim()
        : null;

  if (!title || title.length > 120) {
    return { ok: false, error: "Title is required and must be at most 120 characters" };
  }

  if (description === null || description.length > 2000) {
    return { ok: false, error: "Description must be at most 2000 characters" };
  }

  if (!isValidDateOnly(body.dueDate)) {
    return { ok: false, error: "A valid due date is required" };
  }

  if (!TASK_PRIORITIES.includes(body.priority)) {
    return { ok: false, error: "Priority must be low, medium, or high" };
  }

  const tags = body.tags ?? [];

  if (
    !Array.isArray(tags) ||
    tags.length > 10 ||
    tags.some(
      (tag) =>
        typeof tag !== "string" ||
        tag.trim().length === 0 ||
        tag.trim().length > 30,
    )
  ) {
    return { ok: false, error: "Tags must be up to 10 strings of 1–30 characters" };
  }

  const photoURL = body.photoURL ?? null;

  if (photoURL !== null && !isValidHttpsUrl(photoURL)) {
    return { ok: false, error: "Photo URL must be a valid HTTPS URL" };
  }

  const projectId =
    body.projectId === undefined
      ? null
      : typeof body.projectId === "string"
        ? body.projectId.trim()
        : "";

  if (projectId !== null && !isValidObjectIdString(projectId)) {
    return { ok: false, error: "A valid projectId is required" };
  }

  const status = body.status ?? "todo";
  if (!TASK_STATUSES.includes(status)) {
    return { ok: false, error: `Status must be one of: ${TASK_STATUSES.join(", ")}` };
  }

  const order = body.order ?? 0;
  if (!Number.isSafeInteger(order) || order < 0) {
    return { ok: false, error: "Order must be a non-negative integer" };
  }

  const assigneeId =
    body.assigneeId === undefined || body.assigneeId === null || body.assigneeId === ""
      ? null
      : typeof body.assigneeId === "string"
        ? body.assigneeId.trim()
        : "";

  if (assigneeId !== null && !isValidObjectIdString(assigneeId)) {
    return { ok: false, error: "assigneeId must be a valid ObjectId or null" };
  }

  return {
    ok: true,
    value: {
      title,
      description,
      dueDate: body.dueDate,
      priority: body.priority,
      tags: tags.map((tag) => tag.trim()),
      photoURL,
      projectId,
      status,
      order,
      assigneeId,
    },
  };
}

// Backend validator for project creation requests (for example, POST /api/project).
export function validateProjectBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description =
    body.description === undefined
      ? ""
      : typeof body.description === "string"
        ? body.description.trim()
        : null;

  if (!name || name.length > 100) {
    return { ok: false, error: "Project name is required and must be at most 100 characters" };
  }
  if (description === null || description.length > 1000) {
    return { ok: false, error: "Description must be at most 1000 characters" };
  }

  return { ok: true, value: { name, description } };
}

// Backend validator for credential registration requests.
export function validateRegistrationBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 100) {
    return { ok: false, error: "Name is required and must be at most 100 characters" };
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: "A valid email address is required" };
  }

  if (typeof body.password !== "string" || body.password.length < 8 || body.password.length > 128) {
    return { ok: false, error: "Password must be 8 to 128 characters" };
  }

  const photoURL =
    body.photoURL === undefined || body.photoURL === null
      ? null
      : typeof body.photoURL === "string"
        ? body.photoURL.trim()
        : "";

  if (photoURL !== null && (photoURL === "" || !isValidHttpsUrl(photoURL))) {
    return { ok: false, error: "Photo URL must be a valid HTTPS URL" };
  }

  return {
    ok: true,
    value: {
      name,
      email,
      password: body.password,
      photoURL,
    },
  };
}

// Backend allow-lists and identifier formats used to protect persisted/API values.
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TASK_STATUSES = ["todo", "in_progress", "done"];
export const TASK_PRIORITIES = ["low", "medium", "high"];
export const NOTIFICATION_TYPES = [
  "task_assigned",
  "task_updated",
  "project_invitation",
  "comment_added",
];
export const PROJECT_MEMBER_ROLES = ["owner", "admin", "member"];
export const PROJECT_MEMBER_ASSIGNABLE_ROLES = ["admin", "member"];
export const PROJECT_MEMBER_STATES = ["invited", "accepted"];

// Backend database identifier validation.
export function isValidObjectIdString(value) {
  return typeof value === "string" && OBJECT_ID_REGEX.test(value.trim());
}

// Backend validator for partial task updates (for example, PATCH /api/tasks).
export function validateTaskPatchBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  const patch = {};
  if (body.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length > 120) {
      return { ok: false, error: "Title is required and must be at most 120 characters" };
    }
    patch.title = title;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.trim().length > 2000) {
      return { ok: false, error: "Description must be at most 2000 characters" };
    }
    patch.description = body.description.trim();
  }

  if (body.status !== undefined) {
    if (!TASK_STATUSES.includes(body.status)) {
      return { ok: false, error: `Status must be one of: ${TASK_STATUSES.join(", ")}` };
    }
    patch.status = body.status;
  }

  if (body.order !== undefined) {
    if (!Number.isSafeInteger(body.order) || body.order < 0) {
      return { ok: false, error: "Order must be a non-negative integer" };
    }
    patch.order = body.order;
  }

  if (body.priority !== undefined) {
    if (!TASK_PRIORITIES.includes(body.priority)) {
      return { ok: false, error: "Priority must be low, medium, or high" };
    }
    patch.priority = body.priority;
  }

  if (body.dueDate !== undefined) {
    if (!isValidDateOnly(body.dueDate)) {
      return { ok: false, error: "A valid due date is required" };
    }
    patch.dueDate = body.dueDate;
  }

  if (body.assigneeId !== undefined) {
    if (body.assigneeId === null || body.assigneeId === "") {
      patch.assigneeId = null;
    } else if (isValidObjectIdString(body.assigneeId)) {
      patch.assigneeId = body.assigneeId.trim();
    } else {
      return { ok: false, error: "assigneeId must be a valid ObjectId or null" };
    }
  }

  if (body.tags !== undefined) {
    if (
      !Array.isArray(body.tags) ||
      body.tags.length > 10 ||
      body.tags.some(
        (tag) =>
          typeof tag !== "string" ||
          tag.trim().length === 0 ||
          tag.trim().length > 30,
      )
    ) {
      return { ok: false, error: "Tags must be up to 10 strings of 1–30 characters" };
    }
    patch.tags = body.tags.map((tag) => tag.trim());
  }

  if (body.photoURL !== undefined) {
    if (body.photoURL !== null && !isValidHttpsUrl(body.photoURL)) {
      return { ok: false, error: "Photo URL must be a valid HTTPS URL" };
    }
    patch.photoURL = body.photoURL;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "Provide at least one supported task field" };
  }

  return { ok: true, value: patch };
}

// Backend validator for marking one or all notifications as read.
export function validateNotificationReadBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  if (body.markAll === true) {
    return { ok: true, value: { markAll: true } };
  }

  const notificationId =
    typeof body.notificationId === "string" ? body.notificationId.trim() : "";
  if (!isValidObjectIdString(notificationId)) {
    return { ok: false, error: "A valid notificationId is required" };
  }

  return { ok: true, value: { notificationId } };
}

// Backend validator for adding/inviting a project member.
export function validateProjectMemberBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  const projectId =
    typeof body.projectId === "string" ? body.projectId.trim() : "";

  if (!isValidObjectIdString(projectId)) {
    return { ok: false, error: "A valid projectId is required" };
  }

  const rawUserId =
    body.userId === undefined || body.userId === null
      ? undefined
      : typeof body.userId === "string"
        ? body.userId.trim()
        : null;

  if (
    rawUserId === null ||
    (rawUserId !== undefined && !isValidObjectIdString(rawUserId))
  ) {
    return { ok: false, error: "userId must be a valid ObjectId" };
  }

  const rawEmail =
    body.email === undefined || body.email === null
      ? undefined
      : typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : null;

  if (
    rawEmail === null ||
    (rawEmail !== undefined &&
      (rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)))
  ) {
    return { ok: false, error: "A valid email address is required" };
  }

  if (!rawUserId && !rawEmail) {
    return { ok: false, error: "Either email or userId is required" };
  }

  const role = body.role === undefined ? "member" : body.role;

  if (
    typeof role !== "string" ||
    !PROJECT_MEMBER_ASSIGNABLE_ROLES.includes(role)
  ) {
    return {
      ok: false,
      error: `Role must be one of: ${PROJECT_MEMBER_ASSIGNABLE_ROLES.join(", ")}`,
    };
  }

  const state = body.state === undefined ? "invited" : body.state;

  if (typeof state !== "string" || !PROJECT_MEMBER_STATES.includes(state)) {
    return {
      ok: false,
      error: `State must be one of: ${PROJECT_MEMBER_STATES.join(", ")}`,
    };
  }

  return {
    ok: true,
    value: {
      projectId,
      userId: rawUserId,
      email: rawEmail,
      role,
      state,
    },
  };
}

// Backend validator for changing an existing project member's role or state.
export function validateProjectMemberPatchBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  const memberId =
    typeof body.memberId === "string" ? body.memberId.trim() : "";

  if (!isValidObjectIdString(memberId)) {
    return { ok: false, error: "A valid memberId is required" };
  }

  const role = body.role;
  const state = body.state;

  if (role === undefined && state === undefined) {
    return { ok: false, error: "Provide role or state to update" };
  }

  if (
    role !== undefined &&
    (typeof role !== "string" ||
      !PROJECT_MEMBER_ASSIGNABLE_ROLES.includes(role))
  ) {
    return {
      ok: false,
      error: `Role must be one of: ${PROJECT_MEMBER_ASSIGNABLE_ROLES.join(", ")}`,
    };
  }

  if (
    state !== undefined &&
    (typeof state !== "string" || !PROJECT_MEMBER_STATES.includes(state))
  ) {
    return {
      ok: false,
      error: `State must be one of: ${PROJECT_MEMBER_STATES.join(", ")}`,
    };
  }

  return {
    ok: true,
    value: {
      memberId,
      ...(role !== undefined ? { role } : {}),
      ...(state !== undefined ? { state } : {}),
    },
  };
}

const COMMENT_MAX_LENGTH = 2000;

// Backend validator for creating a task comment (POST /api/comments).
export function validateCommentBody(body) {
  if (!isRecord(body)) {
    return { ok: false, error: "Request body must be an object" };
  }

  const taskId = typeof body.taskId === "string" ? body.taskId.trim() : "";
  if (!isValidObjectIdString(taskId)) {
    return { ok: false, error: "A valid taskId is required" };
  }

  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (!text) {
    return { ok: false, error: "Comment text is required" };
  }
  if (text.length > COMMENT_MAX_LENGTH) {
    return { ok: false, error: "Comment must be 2000 characters or fewer" };
  }

  return { ok: true, value: { taskId, body: text } };
}
