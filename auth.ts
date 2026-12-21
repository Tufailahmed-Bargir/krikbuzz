import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";
import { allowed, authenticate } from "@/features/auth/accounts";
import { credentials } from "@/features/auth/validation";

export const { handlers, auth } = NextAuth(() => ({
  adapter: PrismaAdapter(db()),
  session: { strategy: "jwt", maxAge: 86400 },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(input) {
        const parsed = credentials.safeParse({
          email: input.email,
          password: input.password,
        });
        if (!parsed.success || !(await allowed(parsed.data.email))) return null;
        return authenticate(parsed.data.email, parsed.data.password);
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
}));
