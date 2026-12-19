import { ObjectId } from "mongodb";
import { getAuthenticatedUser } from "@/app/lib/auth";
import { dbConnect } from "@/app/lib/dbConnect";
import {
  isValidObjectIdString,
  validateProjectMemberBody,
  validateProjectMemberPatchBody,
} from "@/app/lib/validators";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeMember(member, userDoc = null, projectDoc = null) {
  return {
    _id: member._id.toString(),
    projectId: member.projectId.toString(),
    userId: member.userId.toString(),
    role: member.role,
    state: member.state,
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
    ...(userDoc
      ? {
          user: {
            _id: userDoc._id.toString(),
            name: userDoc.name ?? null,
            email: userDoc.email ?? null,
            photoURL: userDoc.photoURL ?? null,
          },
        }
      : {}),
    ...(projectDoc
      ? {
          projectTitle: projectDoc.name ?? projectDoc.title ?? "Untitled Project",
        }
      : {}),
  };
}

async function ensureOwnerMemberRecord(project) {
  if (!isValidObjectIdString(project.ownerId)) {
    return;
  }

  const projectMembersCollection = dbConnect("projectMembers");
  const ownerId = new ObjectId(project.ownerId);

  await projectMembersCollection.updateOne(
    { projectId: project._id, userId: ownerId },
    {
      $setOnInsert: {
        projectId: project._id,
        userId: ownerId,
        role: "owner",
        state: "accepted",
        createdAt: project.createdAt ?? new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );
}

async function markInvitationNotificationRead({ recipientId, projectId, readAt }) {
  await dbConnect("notifications").updateMany(
    {
      recipientId,
      projectId,
      type: "project_invitation",
      readAt: null,
    },
    { $set: { readAt } },
  );
}

async function getCallerMembership(project, callerUserId) {
  if (project.ownerId === callerUserId) {
    return { role: "owner", state: "accepted" };
  }

  if (!isValidObjectIdString(callerUserId)) {
    return null;
  }

  return dbConnect("projectMembers").findOne({
    projectId: project._id,
    userId: new ObjectId(callerUserId),
  });
}

function canManageMembers(membership) {
  return (
    membership &&
    membership.state === "accepted" &&
    (membership.role === "owner" || membership.role === "admin")
  );
}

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

    const validation = validateProjectMemberBody(body);

    if (!validation.ok) {
      return Response.json({ error: validation.error }, { status: 422 });
    }

    const { projectId, userId, email, role, state } = validation.value;
    const projectObjectId = new ObjectId(projectId);

    const project = await dbConnect("project").findOne({
      _id: projectObjectId,
    });

    if (!project) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    const callerMembership = await getCallerMembership(project, user.id);

    if (!canManageMembers(callerMembership)) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const userQuery = userId
      ? { _id: new ObjectId(userId) }
      : { email: { $regex: `^${escapeRegExp(email)}$`, $options: "i" } };

    const targetUser = await dbConnect("users").findOne(userQuery, {
      projection: { password: 0 },
    });

    if (!targetUser) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    if (
      userId &&
      email &&
      typeof targetUser.email === "string" &&
      targetUser.email.toLowerCase() !== email
    ) {
      return Response.json(
        { error: "Provided email does not match userId" },
        { status: 422 },
      );
    }

    const targetUserIdStr = targetUser._id.toString();

    if (targetUserIdStr === project.ownerId) {
      return Response.json(
        { error: "Project owner is already a member of this project" },
        { status: 409 },
      );
    }

    await ensureOwnerMemberRecord(project);

    const projectMembersCollection = dbConnect("projectMembers");
    const existingMember = await projectMembersCollection.findOne({
      projectId: projectObjectId,
      userId: targetUser._id,
    });

    if (existingMember) {
      return Response.json(
        { error: "User is already invited or a member of this project" },
        { status: 409 },
      );
    }

    const now = new Date();
    const newMember = {
      projectId: projectObjectId,
      userId: targetUser._id,
      role,
      state,
      createdAt: now,
      updatedAt: now,
    };

    const result = await projectMembersCollection.insertOne(newMember);

    if (state === "invited") {
      await dbConnect("notifications").insertOne({
        recipientId: targetUser._id,
        readAt: null,
        type: "project_invitation",
        projectId: projectObjectId,
        actorId: new ObjectId(user.id),
        createdAt: now,
      });
    }

    return Response.json(
      serializeMember({ ...newMember, _id: result.insertedId }, targetUser, project),
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to add project member:", error);
    return Response.json(
      { error: "Failed to add project member" },
      { status: 500 },
    );
  }
}

export async function GET(request) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectIdParam = searchParams.get("projectId")?.trim();
    const projectMembersCollection = dbConnect("projectMembers");

    // Without projectId, return the current user's pending invitations
    if (!projectIdParam) {
      if (!isValidObjectIdString(user.id)) {
        return Response.json([], { status: 200 });
      }

      const invitations = await projectMembersCollection
        .find({
          userId: new ObjectId(user.id),
          state: "invited",
        })
        .sort({ createdAt: -1 })
        .toArray();

      if (invitations.length === 0) {
        return Response.json([], { status: 200 });
      }

      const projectIds = invitations.map((inv) => inv.projectId);
      const projects = await dbConnect("project")
        .find({ _id: { $in: projectIds } })
        .project({ name: 1, title: 1 })
        .toArray();

      const projectMap = new Map(
        projects.map((p) => [p._id.toString(), p]),
      );

      return Response.json(
        invitations.map((inv) =>
          serializeMember(inv, null, projectMap.get(inv.projectId.toString())),
        ),
        { status: 200 },
      );
    }

    if (!isValidObjectIdString(projectIdParam)) {
      return Response.json(
        { error: "A valid projectId query parameter is required" },
        { status: 400 },
      );
    }

    const projectObjectId = new ObjectId(projectIdParam);
    const project = await dbConnect("project").findOne({
      _id: projectObjectId,
    });

    if (!project) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    const callerMembership = await getCallerMembership(project, user.id);

    if (!callerMembership || callerMembership.state !== "accepted") {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    await ensureOwnerMemberRecord(project);

    const members = await projectMembersCollection
      .find({ projectId: projectObjectId })
      .sort({ createdAt: 1 })
      .toArray();

    const userIds = members.map((m) => m.userId);
    const users =
      userIds.length > 0
        ? await dbConnect("users")
            .find({ _id: { $in: userIds } })
            .project({ password: 0 })
            .toArray()
        : [];

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    return Response.json(
      members.map((m) =>
        serializeMember(m, userMap.get(m.userId.toString()), project),
      ),
      { status: 200 },
    );
  } catch (error) {
    console.error("Failed to fetch project members:", error);
    return Response.json(
      { error: "Failed to fetch project members" },
      { status: 500 },
    );
  }
}

export async function PATCH(request) {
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

    const validation = validateProjectMemberPatchBody(body);

    if (!validation.ok) {
      return Response.json({ error: validation.error }, { status: 422 });
    }

    const { memberId, role, state } = validation.value;
    const memberObjectId = new ObjectId(memberId);
    const projectMembersCollection = dbConnect("projectMembers");

    const existingMember = await projectMembersCollection.findOne({
      _id: memberObjectId,
    });

    if (!existingMember) {
      return Response.json(
        { error: "Project member not found" },
        { status: 404 },
      );
    }

    const project = await dbConnect("project").findOne({
      _id: existingMember.projectId,
    });

    if (!project) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    const callerMembership = await getCallerMembership(project, user.id);
    const isTargetSelf = existingMember.userId.toString() === user.id;
    const isManager = canManageMembers(callerMembership);

    if (role !== undefined) {
      if (!isManager) {
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }
      if (existingMember.role === "owner") {
        return Response.json(
          { error: "Cannot change the role of the project owner" },
          { status: 403 },
        );
      }
    }

    if (state !== undefined) {
      if (existingMember.role === "owner" && state !== "accepted") {
        return Response.json(
          { error: "Cannot change state of the project owner" },
          { status: 403 },
        );
      }
      if (state === "accepted") {
        if (!isTargetSelf && !isManager) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }
      } else if (!isManager) {
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const updates = {
      ...(role !== undefined ? { role } : {}),
      ...(state !== undefined ? { state } : {}),
      updatedAt: new Date(),
    };

    const updatedMember = await projectMembersCollection.findOneAndUpdate(
      { _id: memberObjectId },
      { $set: updates },
      { returnDocument: "after" },
    );

    if (state === "accepted" && existingMember.state !== "accepted") {
      await markInvitationNotificationRead({
        recipientId: existingMember.userId,
        projectId: existingMember.projectId,
        readAt: updates.updatedAt,
      });
    }

    const targetUser = await dbConnect("users").findOne(
      { _id: existingMember.userId },
      { projection: { password: 0 } },
    );

    return Response.json(
      serializeMember(updatedMember, targetUser, project),
      { status: 200 },
    );
  } catch (error) {
    console.error("Failed to update project member:", error);
    return Response.json(
      { error: "Failed to update project member" },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    let memberId = searchParams.get("memberId")?.trim() ?? "";

    if (!memberId) {
      try {
        const body = await request.json();
        if (typeof body?.memberId === "string") {
          memberId = body.memberId.trim();
        }
      } catch {
        // ignore missing body when query param wasn't provided
      }
    }

    if (!isValidObjectIdString(memberId)) {
      return Response.json(
        { error: "A valid memberId is required" },
        { status: 400 },
      );
    }

    const memberObjectId = new ObjectId(memberId);
    const projectMembersCollection = dbConnect("projectMembers");

    const existingMember = await projectMembersCollection.findOne({
      _id: memberObjectId,
    });

    if (!existingMember) {
      return Response.json(
        { error: "Project member not found" },
        { status: 404 },
      );
    }

    if (existingMember.role === "owner") {
      return Response.json(
        { error: "Cannot remove the project owner" },
        { status: 403 },
      );
    }

    const project = await dbConnect("project").findOne({
      _id: existingMember.projectId,
    });

    if (!project) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    const callerMembership = await getCallerMembership(project, user.id);
    const isTargetSelf = existingMember.userId.toString() === user.id;

    if (!isTargetSelf && !canManageMembers(callerMembership)) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    await projectMembersCollection.deleteOne({ _id: memberObjectId });

    await markInvitationNotificationRead({
      recipientId: existingMember.userId,
      projectId: existingMember.projectId,
      readAt: new Date(),
    });

    return Response.json(
      { deleted: true, _id: memberId },
      { status: 200 },
    );
  } catch (error) {
    console.error("Failed to remove project member:", error);
    return Response.json(
      { error: "Failed to remove project member" },
      { status: 500 },
    );
  }
}
