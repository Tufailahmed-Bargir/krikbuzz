const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const site = new URL(
  process.env.SITE_URL ?? (host ? "https://" + host : "http://localhost:3000"),
);
export const indexable =
  process.env.VERCEL_ENV === "production" && site.hostname !== "localhost";
