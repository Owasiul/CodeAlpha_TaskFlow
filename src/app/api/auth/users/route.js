"use server";
import { dbConnect } from "@/app/lib/dbConnect";
import bcrypt from "bcryptjs";
import { validateRegistrationBody } from "@/app/lib/validators";
import { consumeRateLimit } from "@/app/lib/rateLimit";

// post users data
export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const validation = validateRegistrationBody(body);
    if (!validation.ok) {
      return Response.json(
        { success: false, message: validation.error },
        { status: 422 },
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp =
      forwardedFor?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const registrationLimit = consumeRateLimit(
      `register:${clientIp}:${validation.value.email}`,
      { limit: 5, windowMs: 60 * 60 * 1000 },
    );
    if (!registrationLimit.allowed) {
      return Response.json(
        {
          success: false,
          message: "Too many registration attempts. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(registrationLimit.retryAfterSeconds),
          },
        },
      );
    }

    const usersCollection = await dbConnect("users");
    const { name, email, password, photoURL } = validation.value;

    // check if existed or not
    const user = await usersCollection.findOne({ email });
    if (user) {
      return Response.json(
        {
          success: false,
          message: user.password
            ? "An account with this email already exists"
            : "This email is registered with Google. Use Google to sign in.",
        },
        { status: 409 },
      );
    }
    // hash password method
    const hashPassword = await bcrypt.hash(password, 10);
    const newUser = {
      name,
      email,
      password: hashPassword,
      photoURL,
      isEmailVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    // new user
    const result = await usersCollection.insertOne(newUser);
    if (result?.acknowledged) {
      return Response.json(
        { success: true, message: "User created successfully" },
        { status: 201 },
      );
    } else {
      return Response.json(
        { success: false, message: "Failed to create user" },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("Registration error:", error);
    return Response.json(
      { success: false, message: error.message || "Internal server error" },
      { status: 500 },
    );
  }
}

// Get User Data
// export async function GET(request) {
//   try {
//     const result = await usersCollection.find().toArray();
//     return Response.json(result);
//   } catch (error) {
//     return Response.json(
//       { success: false, message: error.message },
//       { status: 400 },
//     );
//   }
// }
