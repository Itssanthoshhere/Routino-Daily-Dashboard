import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import js from "@eslint/js";
import globals from "globals";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    ...js.configs.recommended,
    files: ["**/*.cjs"],
    languageOptions: { globals: globals.node },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "dist/**",
    "node_modules/**",
    ".data/**",
    ".vercel/**",
    ".npm-cache/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "scripts/fixtures/**",
  ]),
]);
