/**
 * CORS + helpers for unauthenticated storefront APIs.
 * Set PUBLIC_WEBSITE_ORIGINS=https://dressify.example.com,http://localhost:3001
 * or leave unset to allow all origins (dev).
 */

export function applyPublicCors(req, res) {
  const allowed = (process.env.PUBLIC_WEBSITE_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = req.headers.origin || "";
  if (!allowed.length || allowed.includes("*")) {
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
  } else if (origin && allowed.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization",
  );
  res.setHeader("Access-Control-Max-Age", "86400");
}

export function handlePublicOptions(req, res) {
  applyPublicCors(req, res);
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}
