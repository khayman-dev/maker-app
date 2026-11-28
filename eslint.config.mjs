import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Module boundary (architecture Section 4, decision 0008, ARCH-12).
// Core code never imports add-on code. Only the app shell in src/app loads
// add-ons, and add-ons never import the app shell.
const addonImport = {
  group: ["@/modules", "@/modules/**", "**/modules", "**/modules/**"],
  message:
    "Core code can't import add-on code (ARCH-12). Connect through the extension registry in src/core/extensions instead.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx,mts}"],
    ignores: ["src/app/**", "src/modules/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [addonImport] }],
    },
  },
  {
    files: ["src/modules/**/*.{ts,tsx,mts}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app", "@/app/**", "**/app/**"],
              message:
                "Add-on code can't import the app shell. Use core code from src/core, and register through the extension registry.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
