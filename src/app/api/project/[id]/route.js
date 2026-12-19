import { getAuthenticatedUser } from "@/app/lib/auth";
import { dbConnect } from "@/app/lib/dbConnect";
import { getAcceptedProjectMember } from "@/app/lib/projectAccess";
import { isValidObjectIdString } from "@/app/lib/validators";

export async function GET(request, { params }) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!isValidObjectIdString(id)) {
      return Response.json({ error: "Invalid project id" }, { status: 400 });
    }

    const access = await getAcceptedProjectMember(id, user.id);
    if (!access) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    return Response.json(access.project);
  } catch (error) {
    console.error("Failed to fetch project:", error);
    return Response.json({ error: "Failed to fetch project" }, { status: 500 });
  }
}
export async function PATCH(request, { params }) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!isValidObjectIdString(id)) {
      return Response.json({ error: "Invalid project id" }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (body?.status !== "open" && body?.status !== "completed") {
      return Response.json(
        { error: "Status must be open or completed" },
        { status: 422 },
      );
    }

    const access = await getAcceptedProjectMember(id, user.id);
    if (!access) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    if (!["owner", "admin"].includes(access.membership.role)) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const projects = dbConnect("project");
    await projects.updateOne(
      { _id: access?.project?._id },
      { $set: { status: body.status, updatedAt: new Date() } },
    );
    const updatedProject = await projects.findOne({
      _id: access.project._id,
    });

    if (!updatedProject) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    return Response.json({
      ...updatedProject,
      _id: updatedProject._id.toString(),
    });
  } catch (error) {
    console.error("Failed to update project:", error);
    return Response.json(
      { error: "Failed to update project" },
      { status: 500 },
    );
  }
}
