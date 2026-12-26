import js from "@eslint/js";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";

const AMBIENT_CLOCK = [
  "NewExpression[callee.name='Date'][arguments.length=0]",
  "CallExpression[callee.object.name='Date'][callee.property.name='now']",
].map((selector) => ({
  selector,
  message: "Principle 14: do not read the ambient clock; inject `Clock` and call clock.now().",
}));

const FREE_STATUS_UPDATE = [
  "AssignmentExpression > MemberExpression.left[property.name=/^(status|state)$/]",
  "ObjectExpression:has(> SpreadElement) > Property[key.name=/^(status|state)$/][value.type='Literal']",
].map((selector) => ({
  selector,
  message: "Principle 9: a status changes only through its state machine (`machine.next`).",
}));

const BARE_ERROR = {
  selector: "ThrowStatement > NewExpression[callee.name='Error']",
  message: "Principle 13: model expected failures as AppError (problem+json), not `new Error`.",
};

// Rethrowing a caught error is fine; starting one is not.
const BUSINESS_THROW = {
  selector: "ThrowStatement > NewExpression",
  message: "Principle 13: an expected failure is a value here; return err(new AppError(...)).",
};

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      ".pnpm-store/**",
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
    // Principle 14: time is injected (Clock). No ambient clock in the API except the Clock implementation itself.
    files: ["apps/api/src/**/*.ts"],
    ignores: ["apps/api/src/shared/clock.ts", "**/*.test.ts", "**/testing.ts"],
    rules: { "no-restricted-syntax": ["error", ...AMBIENT_CLOCK, ...FREE_STATUS_UPDATE] },
  },
  {
    // Principle 13: an expected business failure is an AppError (problem+json), never a bare Error.
    // Bare `throw new Error` stays allowed in shared/ and tests (programmer errors, adapters), not in feature modules.
    files: ["apps/api/src/modules/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-syntax": ["error", ...AMBIENT_CLOCK, ...FREE_STATUS_UPDATE, BARE_ERROR],
    },
  },
  {
    files: ["apps/api/src/modules/*/{domain,application}/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-syntax": ["error", ...AMBIENT_CLOCK, ...FREE_STATUS_UPDATE, BUSINESS_THROW],
    },
  },
  {
    // Principle 4: apps reach data only through the API. Firebase Auth is the one client SDK in use.
    files: [
      "apps/web/**/*.{ts,tsx}",
      "apps/mobile-student/**/*.{ts,tsx}",
      "packages/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(@firebase|firebase|@react-native-firebase)/(firestore|database|storage)",
              message:
                "Principle 4: clients never touch the database or files directly; use the API.",
            },
          ],
        },
      ],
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
