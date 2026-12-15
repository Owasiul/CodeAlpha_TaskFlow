import { ObjectId } from "mongodb";
import { getAuthenticatedUser } from "@/app/lib/auth";
import { dbConnect } from "@/app/lib/dbConnect";
import {
  isValidObjectIdString,
  validateNotificationReadBody,
} from "@/app/lib/validators";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!isValidObjectIdString(user.id)) {
      return Response.json({ error: "Invalid authenticated user" }, { status: 401 });
    }

    const notifications = await dbConnect("notifications")
      .find({ recipientId: new ObjectId(user.id) })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();

    const actorIds = [
      ...new Set(
        notifications
          .map((notification) => notification.actorId?.toString())
          .filter(Boolean),
      ),
    ].map((id) => new ObjectId(id));
    const projectIds = [
      ...new Set(
        notifications
          .map((notification) => notification.projectId?.toString())
          .filter(Boolean),
      ),
    ].map((id) => new ObjectId(id));
    const taskIds = [
      ...new Set(
        notifications
          .map((notification) => notification.taskId?.toString())
          .filter(Boolean),
      ),
    ].map((id) => new ObjectId(id));

    const [actors, projects, tasks] = await Promise.all([
      actorIds.length
        ? dbConnect("users")
            .find({ _id: { $in: actorIds } })
            .project({ name: 1, email: 1 })
            .toArray()
        : [],
      projectIds.length
        ? dbConnect("project")
            .find({ _id: { $in: projectIds } })
            .project({ name: 1, title: 1 })
            .toArray()
        : [],
      taskIds.length
        ? dbConnect("tasks")
            .find({ _id: { $in: taskIds } })
            .project({ title: 1 })
            .toArray()
        : [],
    ]);

    const actorNames = new Map(
      actors.map((actor) => [
        actor._id.toString(),
        actor.name || actor.email || "A teammate",
      ]),
    );
    const projectNames = new Map(
      projects.map((project) => [
        project._id.toString(),
        project.name || project.title || "a project",
      ]),
    );
    const taskTitles = new Map(
      tasks.map((task) => [task._id.toString(), task.title || "a task"]),
    );

    return Response.json(
      notifications.map((notification) => ({
        _id: notification._id.toString(),
        type: notification.type,
        readAt: notification.readAt,
        createdAt: notification.createdAt,
        actorName: notification.actorId
          ? actorNames.get(notification.actorId.toString()) || "A teammate"
          : "A teammate",
        projectName: notification.projectId
          ? projectNames.get(notification.projectId.toString()) || "a project"
          : null,
        taskTitle: notification.taskId
          ? taskTitles.get(notification.taskId.toString()) || "a task"
          : null,
      })),
    );
  } catch (error) {
    console.error("Failed to fetch notifications:", error);
    return Response.json({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}

export async function PATCH(request) {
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
    const validation = validateNotificationReadBody(body);
    if (!validation.ok) {
      return Response.json({ error: validation.error }, { status: 422 });
    }

    const now = new Date();
    const recipientId = new ObjectId(user.id);
    const notifications = dbConnect("notifications");
    if (validation.value.markAll) {
      const result = await notifications.updateMany(
        { recipientId, readAt: null },
        { $set: { readAt: now } },
      );
      return Response.json({ updatedCount: result.modifiedCount });
    }

    const result = await notifications.updateOne(
      {
        _id: new ObjectId(validation.value.notificationId),
        recipientId,
      },
      { $set: { readAt: now } },
    );
    if (!result.matchedCount) {
      return Response.json({ error: "Notification not found" }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("Failed to update notifications:", error);
    return Response.json({ error: "Failed to update notifications" }, { status: 500 });
  }
}
