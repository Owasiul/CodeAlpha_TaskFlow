import NextAuth from "next-auth";
import { authOptions } from "@/app/lib/authOptions";

// NextAuth v4 uses Node.js APIs and reads request cookies on every request.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
