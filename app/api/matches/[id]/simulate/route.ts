import { requireUser, problem } from "@/features/auth/identity";
import { tick, flush } from "@/features/match/simulator";
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser(request, "admin");
  if (user instanceof Response) return user;
  if ((await params).id !== "demo") return problem("Unknown match", 404);
  const delay = await tick();
  await flush();
  return Response.json({ status: "ok", nextCheckMs: delay });
}
