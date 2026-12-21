import Redis from "ioredis";

export function connect() {
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("REDIS_URL required");
  const client = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 1500,
    commandTimeout: 1500,
  });
  client.on("error", () => console.error("Match broker unavailable"));
  return client;
}
export function channel(id: string) {
  return (
    "krikbuzz:" + (process.env.STREAM_NAMESPACE || "local") + ":balls:" + id
  );
}
let publisher: Redis | undefined;
export function publish(id: string, event: unknown) {
  publisher ??= connect();
  return publisher.publish(channel(id), JSON.stringify(event));
}
