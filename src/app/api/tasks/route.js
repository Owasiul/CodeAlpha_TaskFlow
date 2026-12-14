import { ObjectId } from "mongodb";
import { getAuthenticatedUser } from "@/app/lib/auth";
import { dbConnect } from "@/app/lib/dbConnect";
import {
  getAcceptedProjectMember,
  isAcceptedProjectMember,
} from "@/app/lib/projectAccess";
import { isValidObjectIdString, validateTaskBody } from "@/app/lib/validators";

function serializeTask(task) {
  return {
    ...task,
    _id: task._id.toString(),
    projectId: task.projectId.toString(),
    assigneeId: task.assigneeId?.toString() ?? null,
    createdBy: task.createdBy.toString(),
  };
}

async function getNextTaskOrder(tasks, projectId, status) {
  const lastTask = await tasks
    .find({ projectId, status })
    .sort({ order: -1, createdAt: -1 })
    .limit(1)
    .next();
  return (lastTask?.order ?? -1) + 1;
}

// GET the taskes according to the projects
export async function GET(request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const projectId = new URL(request.url).searchParams
      .get("projectId")
      ?.trim();
    if (!isValidObjectIdString(projectId)) {
      return Response.json(
        { error: "A valid projectId is required" },
        { status: 400 },
      );
    }

    if (!(await isAcceptedProjectMember(projectId, user.id))) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    const tasks = await dbConnect("tasks")
      .find({ projectId: new ObjectId(projectId) })
      .sort({ status: 1, order: 1, createdAt: 1 })
      .toArray();

    return Response.json(tasks.map(serializeTask));
  } catch (error) {
    console.error("Failed to fetch tasks:", error);
    return Response.json({ error: "Failed to fetch tasks" }, { status: 500 });
  }
}

// POST
export async function POST(request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!isValidObjectIdString(user.id)) {
      return Response.json(
        { error: "Invalid authenticated user" },
        { status: 401 },
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const validation = validateTaskBody(body);
    if (!validation.ok) {
      return Response.json({ error: validation.error }, { status: 422 });
    }
    const { projectId, assigneeId, status } = validation.value;
    if (!projectId) {
      return Response.json(
        { error: "A valid projectId is required" },
        { status: 422 },
      );
    }

    const access = await getAcceptedProjectMember(projectId, user.id);
    if (!access)
      return Response.json({ error: "Project not found" }, { status: 404 });

    const projectObjectId = new ObjectId(projectId);
    const assignedObjectId = assigneeId ? new ObjectId(assigneeId) : null;
    if (
      assignedObjectId &&
      !(await dbConnect("projectMembers").findOne({
        projectId: projectObjectId,
        userId: assignedObjectId,
        state: "accepted",
      })) &&
      access.project.ownerId !== assigneeId
    ) {
      return Response.json(
        { error: "Assignee must be an accepted project member" },
        { status: 422 },
      );
    }

    const tasks = dbConnect("tasks");
    const order = await getNextTaskOrder(tasks, projectObjectId, status);
    const now = new Date();
    const task = {
      projectId: projectObjectId,
      title: validation.value.title,
      description: validation.value.description,
      status,
      order,
      priority: validation.value.priority,
      dueDate: validation.value.dueDate,
      assigneeId: assignedObjectId,
      createdBy: new ObjectId(user.id),
      tags: validation.value.tags,
      photoURL: validation.value.photoURL,
      createdAt: now,
      updatedAt: now,
    };

    const result = await tasks.insertOne(task);

    if (assignedObjectId && !assignedObjectId.equals(user.id)) {
      await dbConnect("notifications").insertOne({
        recipientId: assignedObjectId,
        readAt: null,
        type: "task_assigned",
        projectId: projectObjectId,
        taskId: result.insertedId,
        actorId: new ObjectId(user.id),
        createdAt: now,
      });
    }

    return Response.json(serializeTask({ ...task, _id: result.insertedId }), {
      status: 201,
    });
  } catch (error) {
    console.error("Failed to create task:", error);
    return Response.json({ error: "Failed to create task" }, { status: 500 });
  }
}

// PATCH
export async function PATCH(request) {
  try {
    const user = getAuthenticatedUser();
    const projectId = request.body;
    if (!user) {
      return Response.json("user isn't authenticated");
    }
    if (!projectId) throw new Error("Project couldn't found");

    const validation = validateTaskBody(body);
    if (!validation.ok) {
      return Response.json({ error: validation.error }, { status: 422 });
    }
    const updatedTask = {
      title: validation.value.title,
      description: validation.value.description,
      status,
      priority: validation.value.priority,
      dueDate: validation.value.dueDate,
      assigneeId: assignedObjectId,
      tags: validation.value.tags,
      photoURL: validation.value.photoURL,
      updatedAt: now,
    };

    const result = await tasks.insertOne(updatedTask);
    return Response.json(result);
  } catch (error) {
    return Response.json(error.message);
  }
}
