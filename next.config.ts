import { randomBytes } from "node:crypto";
import type { NextConfig } from "next";

// A key made once per build. On a host that runs pages and API routes as separate servers, all of them get the same one.
process.env.RELEASE_KEY ??= randomBytes(32).toString("hex");

const nextConfig: NextConfig = {
  devIndicators: false,
  // Only src/lib/signing.ts reads it, so it stays in the server code.
  env: { RELEASE_KEY: process.env.RELEASE_KEY },
  // Several projects sit side by side; without this Next guesses the wrong root folder.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
