import { ObjectId } from "mongodb";
import { getAuthenticatedUser } from "@/app/lib/auth";
import { dbConnect } from "@/app/lib/dbConnect";
import { isValidObjectIdString } from "@/app/lib/validators";

export async function GET(request, { params }) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!isValidObjectIdString(id)) {
      return Response.json({ message: "Invalid user id" }, { status: 400 });
    }

    const result = await dbConnect("users").findOne(
      { _id: new ObjectId(id) },
      { projection: { _id: 0, name: 1, email: 1, photoURL: 1 } },
    );

    if (!result) {
      return Response.json({ message: "User not found" }, { status: 404 });
    }

    return Response.json({
      name: result.name ?? null,
      email: result.email ?? null,
      photoURL: result.photoURL ?? null,
    });
  } catch (error) {
    console.error("Failed to fetch user:", error);
    return Response.json({ error: "Failed to fetch user" }, { status: 500 });
  }
}
