import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Rendering raw HTML is an XSS vector. See docs/SECURITY.md §3.3.
      "react/no-danger": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "no-console": ["error", { allow: ["warn", "error"] }],
      // The service-role Supabase client bypasses RLS. Only allowlisted server modules may import it.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/server/supabase/admin", "**/server/supabase/admin"],
              message:
                "The service-role client bypasses RLS. Import it only from allowlisted modules (see docs/ARCHITECTURE.md §2).",
            },
          ],
        },
      ],
    },
  },
  {
    // shadcn's chart injects a generated <style> tag built from static config, not user input.
    files: ["src/components/ui/chart.tsx"],
    rules: { "react/no-danger": "off" },
  },
  {
    files: ["tests/**", "scripts/**", "*.config.*"],
    rules: { "no-console": "off" },
  },
  {
    // Allowlist for the service-role client (each use must authorise first).
    files: [
      "src/server/storage/**",
      "src/server/notifications/**",
      "src/server/services/contact.ts",
      "tests/**",
    ],
    rules: { "no-restricted-imports": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
