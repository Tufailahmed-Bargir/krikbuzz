import { digest } from "@/features/auth/accounts";
import { db } from "@/lib/db";
export async function POST(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([\w-]+)$/i)?.[1];
  if (!token)
    return Response.json({ error: "Bearer token required" }, { status: 401 });
  await db().apiToken.deleteMany({ where: { digest: digest(token) } });
  return new Response(null, { status: 204 });
}
