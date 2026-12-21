import { expect, test } from "bun:test";
import { sameOrigin } from "@/lib/origin";

function check(host: string, origin?: string, url = "http://localhost:38130") {
  return sameOrigin(
    new Request(url, { headers: { host, ...(origin ? { origin } : {}) } }),
  );
}

test("loopback origin must match the browser host, scheme and port", () => {
  for (const host of ["127.0.0.1:38130", "localhost:38130", "[::1]:38130"]) {
    expect(check(host, "http://" + host)).toBe(true);
  }
  for (const origin of [
    undefined,
    "null",
    "http://localhost:38130",
    "http://127.0.0.1:3000",
    "https://127.0.0.1:38130",
    "http://example.com:38130",
  ]) {
    expect(check("127.0.0.1:38130", origin)).toBe(false);
  }
  expect(check("example.com:38130", "http://example.com:38130")).toBe(false);
});
test("public requests still require the exact original origin", () => {
  expect(
    check("example.com", "https://example.com", "https://example.com/api"),
  ).toBe(true);
  expect(
    check("example.com", "http://127.0.0.1:38130", "https://example.com/api"),
  ).toBe(false);
});
