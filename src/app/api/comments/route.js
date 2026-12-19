import { ObjectId } from "mongodb";
import { getAuthenticatedUser } from "@/app/lib/auth";
import { dbConnect } from "@/app/lib/dbConnect";
import { isAcceptedProjectMember } from "@/app/lib/projectAccess";
import { isValidObjectIdString, validateCommentBody } from "@/app/lib/validators";

function serializeComment(comment) {
  return {
    _id: comment._id.toString(),
    taskId: comment.taskId.toString(),
    projectId: comment.projectId.toString(),
    authorId: comment.authorId.toString(),
    body: comment.body,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

async function getVisibleTask(taskId, userId) {
  if (!isValidObjectIdString(taskId)) return { error: "A valid taskId is required", status: 400 };

  const task = await dbConnect("tasks").findOne({ _id: new ObjectId(taskId) });
  if (!task || !(await isAcceptedProjectMember(task.projectId.toString(), userId))) {
    return { error: "Task not found", status: 404 };
  }

  return { task };
}

export async function GET(request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const taskId = new URL(request.url).searchParams.get("taskId")?.trim();
    const visible = await getVisibleTask(taskId, user.id);
    if (visible.error) return Response.json({ error: visible.error }, { status: visible.status });

    const comments = await dbConnect("comments")
      .find({ taskId: visible.task._id })
      .sort({ createdAt: 1 })
      .toArray();

    return Response.json(comments.map(serializeComment));
  } catch (error) {
    console.error("Failed to fetch comments:", error);
    return Response.json({ error: "Failed to fetch comments" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!isValidObjectIdString(user.id)) {
      return Response.json({ error: "Invalid authenticated user" }, { status: 401 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const validation = validateCommentBody(body);
    if (!validation.ok) return Response.json({ error: validation.error }, { status: 422 });

    const visible = await getVisibleTask(validation.value.taskId, user.id);
    if (visible.error) return Response.json({ error: visible.error }, { status: visible.status });

    const now = new Date();
    const authorId = new ObjectId(user.id);
    const comment = {
      taskId: visible.task._id,
      projectId: visible.task.projectId,
      authorId,
      body: validation.value.body,
      createdAt: now,
      updatedAt: now,
    };

    const result = await dbConnect("comments").insertOne(comment);

    const recipientIds = [
      visible.task.assigneeId,
      visible.task.createdBy,
    ].filter(Boolean);
    const uniqueRecipientIds = [
      ...new Map(
        recipientIds
          .filter((recipientId) => !recipientId.equals(authorId))
          .map((recipientId) => [recipientId.toString(), recipientId]),
      ).values(),
    ];

    if (uniqueRecipientIds.length > 0) {
      await dbConnect("notifications").insertMany(
        uniqueRecipientIds.map((recipientId) => ({
          recipientId,
          readAt: null,
          type: "comment_added",
          projectId: visible.task.projectId,
          taskId: visible.task._id,
          actorId: authorId,
          createdAt: now,
        })),
      );
    }

    return Response.json(serializeComment({ ...comment, _id: result.insertedId }), { status: 201 });
  } catch (error) {
    console.error("Failed to create comment:", error);
    return Response.json({ error: "Failed to create comment" }, { status: 500 });
  }
}
