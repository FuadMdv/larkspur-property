import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const memory = globalThis as typeof globalThis & { larkspurSecret?: string };

/** Without APP_SECRET each start gets its own random key, so links and sign-ins end when the server restarts. */
function secret() {
  if (process.env.APP_SECRET) return process.env.APP_SECRET;
  // Several servers with a key each would not accept each other's links.
  if (process.env.DATABASE_URL) throw new Error("Set APP_SECRET as well when DATABASE_URL is set");
  return (memory.larkspurSecret ??= randomBytes(32).toString("hex"));
}

const signature = (purpose: string, text: string) => createHmac("sha256", secret()).update(`${purpose}:${text}`).digest("base64url");

/** `purpose` keeps a vendor link from being used as a sign-in cookie and the other way round. */
export function sign(purpose: string, value: object): string {
  const text = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${text}.${signature(purpose, text)}`;
}

export function verify(purpose: string, token: string): unknown {
  const [text, given, ...rest] = token.split(".");
  if (!text || !given || rest.length) return null;
  const expected = Buffer.from(signature(purpose, text));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return JSON.parse(Buffer.from(text, "base64url").toString());
}
