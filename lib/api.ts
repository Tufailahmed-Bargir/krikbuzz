export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    "/api/matches/demo/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.error ?? "Service unavailable. Try again.");
  return data;
}
