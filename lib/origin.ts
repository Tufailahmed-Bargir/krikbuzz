export function sameOrigin(request: Request) {
  const target = new URL(request.url);
  const host = request.headers.get("host");
  // NextURL rewrites loopback IPs to localhost. Recover only the literal
  // loopback host the browser requested, keeping the original scheme and port.
  if (target.hostname === "localhost" && host) {
    const suffix = target.port ? ":" + target.port : "";
    if (host === "127.0.0.1" + suffix) target.hostname = "127.0.0.1";
    else if (host === "[::1]" + suffix) target.hostname = "[::1]";
    else if (host !== target.host) return false;
  }
  return request.headers.get("origin") === target.origin;
}
