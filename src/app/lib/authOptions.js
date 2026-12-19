import { dbConnect } from "@/app/lib/dbConnect";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { consumeRateLimit, resetRateLimit } from "@/app/lib/rateLimit";

export const authOptions = {
  // Configure one or more authentication providers
  providers: [
    CredentialsProvider({
      //"Sign in with..{name} button
      name: "Credentials",
      //   Inputs
      credentials: {
        email: {
          label: "email",
          type: "email",
          placeholder: "jsmith@gmail.com",
        },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const email =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";
        if (!email || !password) {
          return null;
        }

        const rateLimitKey = `login:${email}`;
        const loginLimit = consumeRateLimit(rateLimitKey, {
          limit: 10,
          windowMs: 15 * 60 * 1000,
        });
        if (!loginLimit.allowed) {
          throw new Error(
            `Too many login attempts. Try again in ${loginLimit.retryAfterSeconds} seconds.`,
          );
        }

        const usersCollection = await dbConnect("users");
        const user = await usersCollection.findOne({ email });
        if (!user || typeof user.password !== "string" || !user.password) {
          return null;
        }
        let passwordOk = false;
        try {
          passwordOk = await bcrypt.compare(password, user.password);
        } catch {
          return null;
        }
        if (passwordOk) {
          resetRateLimit(rateLimitKey);
          return {
            id: user._id.toString(),
            email: user.email,
            name: user.name,
          };
        }
        return null;
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      httpOptions: {
        timeout: 10000, // increase to 10 seconds
      },
    }),
    // ...add more providers here
  ],
  pages: {
    signIn: "/login",
    register: "/register",
  },

  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "google") {
        return profile?.email_verified !== false;
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (user?.email) {
        const usersCollection = await dbConnect("users");
        const email = user.email.trim().toLowerCase();
        let existingUser = await usersCollection.findOne({ email });

        if (!existingUser) {
          const newUser = {
            name: user.name || "Unknown",
            email,
            photoURL: user.image || user.photoURL || null,
            isEmailVerified: account?.provider === "google",
            createdAt: new Date().toISOString(),
          };
          const result = await usersCollection.insertOne(newUser);
          existingUser = { ...newUser, _id: result.insertedId };
        }

        token.id = existingUser._id.toString();
        token.email = email;
        token.name = user.name || existingUser.name;
      }
      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user._id = token.id;
        session.user.email = token.email;
        session.user.name = token.name;
      }
      return session;
    },
  },

  secret: process.env.NEXTAUTH_SECRET,
};
