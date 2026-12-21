import { sameOrigin } from "@/lib/origin";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { digest, profile } from "./accounts";

export function problem(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function identity(request: Request) {
  const header = request.headers.get("authorization");
  if (header !== null) {
    const value = header.match(/^Bearer ([\w-]{43})$/i)?.[1];
    if (!value) return null;
    const token = await db().apiToken.findUnique({
      where: { digest: digest(value) },
      select: { expires: true, user: { select: profile } },
    });
    return token && token.expires > new Date() ? token.user : null;
  }
  if (request.method !== "GET" && !sameOrigin(request)) return null;
  return currentUser();
}

export async function currentUser() {
  const id = (await auth())?.user?.id;
  return id ? db().user.findUnique({ where: { id }, select: profile }) : null;
}

export async function requireUser(request: Request, role?: "admin" | "fan") {
  const user = await identity(request);
  if (!user) return problem("Sign in to continue.", 401);
  if (role && user.role !== role)
    return problem("Insufficient permissions.", 403);
  return user;
}
