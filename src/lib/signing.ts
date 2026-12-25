import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Outside a build, in tests for example, there is no release key.
const startKey = randomBytes(32).toString("hex");

/** Without APP_SECRET the key of this release signs, so links and sign-ins end with the next release. */
const secret = () => process.env.APP_SECRET || process.env.RELEASE_KEY || startKey;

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
