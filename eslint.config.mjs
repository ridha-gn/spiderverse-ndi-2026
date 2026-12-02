import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // public/draco is the decoder shipped with three.js (third-party, minified): not ours to lint.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "drizzle/**", "public/draco/**"]),
]);
