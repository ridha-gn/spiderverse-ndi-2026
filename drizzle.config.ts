import { readFileSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// drizzle-kit does not read .env.local by itself; load DATABASE_URL from it
// when it is not already in the environment (local development).
if (!process.env.DATABASE_URL) {
  try {
    const line = readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith("DATABASE_URL_UNPOOLED=")) ??
      readFileSync(".env.local", "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
    if (line) process.env.DATABASE_URL = line.slice(line.indexOf("=") + 1).replace(/^"|"$/g, "");
  } catch {
    // No .env.local: drizzle-kit will report the missing URL itself.
  }
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
