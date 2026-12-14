import { ObjectId } from "mongodb";
import { dbConnect } from "@/app/lib/dbConnect";
import { getAuthenticatedUser } from "@/app/lib/auth";
import {
  isValidObjectIdString,
  validateProjectBody,
} from "@/app/lib/validators";

export async function POST(request) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const validation = validateProjectBody(body);

    if (!validation.ok) {
      return Response.json({ error: validation.error }, { status: 422 });
    }

    const now = new Date();
    const newProject = {
      name: validation.value.name,
      description: validation.value.description,
      status: "open",
      ownerId: user.id,
      createdAt: now,
      updatedAt: now,
    };

    const result = await dbConnect("project").insertOne(newProject);

    if (isValidObjectIdString(user.id)) {
      await dbConnect("projectMembers").insertOne({
        projectId: result.insertedId,
        userId: new ObjectId(user.id),
        role: "owner",
        state: "accepted",
        createdAt: now,
        updatedAt: now,
      });
    }

    return Response.json(
      { ...newProject, _id: result.insertedId },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create project:", error);
    return Response.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    let memberProjectIds = [];

    if (isValidObjectIdString(user.id)) {
      const acceptedMemberships = await dbConnect("projectMembers")
        .find({
          userId: new ObjectId(user.id),
          state: "accepted",
        })
        .project({ projectId: 1 })
        .toArray();

      memberProjectIds = acceptedMemberships.map((m) => m.projectId);
    }

    const query =
      memberProjectIds.length > 0
        ? {
            $or: [{ ownerId: user.id }, { _id: { $in: memberProjectIds } }],
          }
        : { ownerId: user.id };

    const projects = await dbConnect("project")
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    return Response.json(projects, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch projects:", error);
    return Response.json(
      { error: "Failed to fetch projects" },
      { status: 500 },
    );
  }
}

export async function PATCH(request) {
  try {
    const user = await getAuthenticatedUser();
    const projectId = request.body;
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    } else if (!projectId) {
      return Response.json({ error: "project not found" }, { status: 500 });
    }
    
    const updateProject = {
      status: "completed",
    };
    return Response.json({ ...updateProject }, { status: 201 });
  } catch (error) {
    console.error("Failed to:", error);
    return Response.json({ error: "Failed" }, { status: 500 });
  }
}
