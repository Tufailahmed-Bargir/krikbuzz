import { hash, verify } from "@node-rs/argon2";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { connect } from "@/lib/redis";
import { credentials, signup } from "./validation";

export const profile = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
const params = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
let limiter: ReturnType<typeof connect> | undefined;
export async function allowed(email: string) {
  limiter ??= connect();
  const key = "auth:" + digest(email);
  const count = await limiter.eval(
    "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
    1,
    key,
  );
  return Number(count) <= 12;
}
export async function authenticate(email: string, password: string) {
  const user = await db().user.findUnique({
    where: { email },
    select: { ...profile, passwordHash: true },
  });
  if (!user?.passwordHash) {
    await hash(password, params);
    return null;
  }
  if (!(await verify(user.passwordHash, password))) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function exchange(request: Request, register: boolean) {
  const schema = register ? signup : credentials;
  const result = schema.safeParse(await request.json().catch(() => null));
  if (!result.success)
    return Response.json(
      { error: result.error.issues[0].message },
      { status: 400 },
    );
  const { email, password } = result.data;
  try {
    if (!(await allowed(email)))
      return Response.json(
        { error: "Try again in a minute." },
        { status: 429 },
      );
    const user =
      "name" in result.data && typeof result.data.name === "string"
        ? await db().user.create({
            data: {
              email,
              name: result.data.name,
              passwordHash: await hash(password, params),
            },
            select: profile,
          })
        : await authenticate(email, password);
    if (!user)
      return Response.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    const token = randomBytes(32).toString("base64url");
    await db().apiToken.create({
      data: {
        digest: digest(token),
        userId: user.id,
        expires: new Date(Date.now() + 86400000),
      },
    });
    return Response.json(
      { token, user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002")
      return Response.json(
        { error: "Email already registered." },
        { status: 409 },
      );
    return Response.json(
      { error: "Accounts temporarily unavailable." },
      { status: 503 },
    );
  }
}
