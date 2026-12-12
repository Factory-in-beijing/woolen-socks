import js from "@eslint/js";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/generated/**",
      "**/next-env.d.ts",
      "**/playwright-report/**",
      "**/test-results/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // Principle 19: strict TypeScript, no `any`, discriminated unions, small explicit types.
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "off", // needs type info; enabled for typed files below
      "no-console": "error", // structured logger only (principle 23)
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-floating-promises": "error",
    },
  },
  {
    files: ["**/*.{js,cjs,mjs}", "**/*.config.ts", "load/**", "e2e/**"],
    languageOptions: { parserOptions: { projectService: false } },
    rules: {
      "@typescript-eslint/no-floating-promises": "off",
      "@typescript-eslint/switch-exhaustiveness-check": "off",
      "no-console": "off",
    },
  },
  {
    // Rules of React: hooks order plus the React Compiler checks. The compiler silently skips a component that
    // breaks them, so a violation here is a lost optimisation, not just a style issue.
    files: [
      "apps/mobile-student/**/*.{ts,tsx}",
      "apps/web/**/*.{ts,tsx}",
      "packages/ui/**/*.{ts,tsx}",
    ],
    ...reactHooks.configs.flat["recommended-latest"],
  },
  {
    // node:test registers tests with top-level calls whose promises are owned by the runner.
    files: ["**/*.test.ts"],
    rules: { "@typescript-eslint/no-floating-promises": "off" },
  },
  {
    files: ["load/**/*.js"],
    languageOptions: { globals: { __ENV: "readonly" } },
  },
  {
    files: ["**/*.cjs"],
    languageOptions: {
      globals: { module: "writable", require: "readonly", __dirname: "readonly" },
    },
    // CommonJS config files (e.g. metro.config.cjs) can only load modules with require().
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  prettier,
);
