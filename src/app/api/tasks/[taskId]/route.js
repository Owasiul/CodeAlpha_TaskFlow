import { ObjectId } from "mongodb";
import { getAuthenticatedUser } from "@/app/lib/auth";
import { dbConnect } from "@/app/lib/dbConnect";
import { isAcceptedProjectMember } from "@/app/lib/projectAccess";
import {
  isValidObjectIdString,
  validateTaskPatchBody,
} from "@/app/lib/validators";

async function getNextTaskOrder(tasks, projectId, status) {
  const lastTask = await tasks
    .find({ projectId, status })
    .sort({ order: -1, createdAt: -1 })
    .limit(1)
    .next();
  return (lastTask?.order ?? -1) + 1;
}

export async function PATCH(request, { params }) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!isValidObjectIdString(user.id)) {
      return Response.json({ error: "Invalid authenticated user" }, { status: 401 });
    }

    const { taskId } = await params;
    if (!isValidObjectIdString(taskId)) {
      return Response.json({ error: "A valid taskId is required" }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const validation = validateTaskPatchBody(body);
    if (!validation.ok) return Response.json({ error: validation.error }, { status: 422 });

    const tasks = dbConnect("tasks");
    const taskObjectId = new ObjectId(taskId);
    const task = await tasks.findOne({ _id: taskObjectId });
    if (!task) return Response.json({ error: "Task not found" }, { status: 404 });
    if (!(await isAcceptedProjectMember(task.projectId.toString(), user.id))) {
      return Response.json({ error: "Task not found" }, { status: 404 });
    }

    const patch = validation.value;
    if (Object.hasOwn(patch, "assigneeId") && patch.assigneeId !== null) {
      const assigneeObjectId = new ObjectId(patch.assigneeId);
      const project = await dbConnect("project").findOne({ _id: task.projectId });
      const isMember = await dbConnect("projectMembers").findOne({
        projectId: task.projectId,
        userId: assigneeObjectId,
        state: "accepted",
      });
      if (!isMember && project?.ownerId !== patch.assigneeId) {
        return Response.json({ error: "Assignee must be an accepted project member" }, { status: 422 });
      }
    }

    const update = {
      ...patch,
      ...(Object.hasOwn(patch, "assigneeId")
        ? { assigneeId: patch.assigneeId ? new ObjectId(patch.assigneeId) : null }
        : {}),
      updatedAt: new Date(),
    };

    if (patch.status && patch.status !== task.status && patch.order === undefined) {
      update.order = await getNextTaskOrder(tasks, task.projectId, patch.status);
    }

    await tasks.updateOne({ _id: taskObjectId }, { $set: update });

    if (
      update.assigneeId &&
      !update.assigneeId.equals(user.id) &&
      !update.assigneeId.equals(task.assigneeId)
    ) {
      await dbConnect("notifications").insertOne({
        recipientId: update.assigneeId,
        readAt: null,
        type: "task_assigned",
        projectId: task.projectId,
        taskId: taskObjectId,
        actorId: new ObjectId(user.id),
        createdAt: new Date(),
      });
    }

    const updatedAt = new Date();
    const recipientIds = [
      task.assigneeId,
      task.createdBy,
    ].filter(Boolean);
    const uniqueRecipientIds = [
      ...new Map(
        recipientIds
          .filter((recipientId) => !recipientId.equals(user.id))
          .map((recipientId) => [recipientId.toString(), recipientId]),
      ).values(),
    ];

    if (uniqueRecipientIds.length > 0) {
      await dbConnect("notifications").insertMany(
        uniqueRecipientIds.map((recipientId) => ({
          recipientId,
          readAt: null,
          type: "task_updated",
          projectId: task.projectId,
          taskId: taskObjectId,
          actorId: new ObjectId(user.id),
          createdAt: updatedAt,
        })),
      );
    }

    const updatedTask = await tasks.findOne({ _id: taskObjectId });
    return Response.json({ ...updatedTask, _id: updatedTask._id.toString(), projectId: updatedTask.projectId.toString(), assigneeId: updatedTask.assigneeId?.toString() ?? null, createdBy: updatedTask.createdBy.toString() });
  } catch (error) {
    console.error("Failed to update task:", error);
    return Response.json({ error: "Failed to update task" }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const { taskId } = await params;
    if (!isValidObjectIdString(taskId)) {
      return Response.json({ error: "A valid taskId is required" }, { status: 400 });
    }

    const tasks = dbConnect("tasks");
    const task = await tasks.findOne({ _id: new ObjectId(taskId) });
    if (!task) return Response.json({ error: "Task not found" }, { status: 404 });
    if (!(await isAcceptedProjectMember(task.projectId.toString(), user.id))) {
      return Response.json({ error: "Task not found" }, { status: 404 });
    }

    await tasks.deleteOne({ _id: task._id });
    await dbConnect("comments").deleteMany({ taskId: task._id });
    await dbConnect("notifications").deleteMany({ taskId: task._id });
    return Response.json({ success: true });
  } catch (error) {
    console.error("Failed to delete task:", error);
    return Response.json({ error: "Failed to delete task" }, { status: 500 });
  }
}
