/**
 * Architecture gate (CI "architecture"). Encodes principles 3, 4, 15, 18, 19 as import rules.
 * apps/api/src/modules/<m>/{http,application,domain,infrastructure}, definition.ts, index.ts
 */
const MODULE = "^apps/api/src/modules/([^/]+)/";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Cycles make modules impossible to reason about (principle 18).",
      from: {},
      to: { circular: true },
    },
    {
      name: "module-public-interface-only",
      severity: "error",
      comment: "A module may import another module only through its index.ts (principle 3).",
      from: { path: MODULE },
      to: {
        path: MODULE,
        pathNot: [`${MODULE.replace("([^/]+)", "$1")}`, "^apps/api/src/modules/[^/]+/index\\.ts$"],
      },
    },
    {
      name: "domain-is-pure",
      severity: "error",
      comment:
        "domain = clean TypeScript: no SDKs, no frameworks, no outer layers (principles 3, 18, 20).",
      from: { path: `${MODULE}domain/` },
      to: {
        path: [
          `${MODULE}(application|infrastructure|http)/`,
          "^apps/api/src/shared/infrastructure/",
        ],
      },
    },
    {
      name: "domain-no-npm-sdk",
      severity: "error",
      comment:
        "No third-party runtime package inside domain, except zod at boundaries is NOT allowed here either.",
      from: { path: `${MODULE}domain/` },
      to: { dependencyTypes: ["npm", "npm-dev", "npm-peer", "npm-optional"] },
    },
    {
      name: "application-and-domain-not-to-adapters",
      severity: "error",
      comment:
        "Principles 7, 8, 11: feature modules reach the outside world through ports only. Adapters (shared/infrastructure) are wired in the composition root and run in jobs, never imported by domain/application.",
      from: { path: `${MODULE}(domain|application)/`, pathNot: "\\.test\\.ts$" },
      to: { path: "^apps/api/src/shared/infrastructure/" },
    },
    {
      name: "application-not-to-outer",
      severity: "error",
      comment:
        "Use cases depend on domain and ports, never on http or infrastructure (domain ← application ← infrastructure).",
      from: { path: `${MODULE}application/` },
      to: { path: `${MODULE}(infrastructure|http)/` },
    },
    {
      name: "infrastructure-not-to-http",
      severity: "error",
      from: { path: `${MODULE}infrastructure/` },
      to: { path: `${MODULE}http/` },
    },
    {
      name: "infrastructure-not-to-application",
      severity: "error",
      comment:
        "Infrastructure implements ports of domain/application; it never calls use cases (domain <- application <- infrastructure).",
      from: { path: `${MODULE}infrastructure/` },
      to: { path: `${MODULE}application/` },
    },
    {
      name: "http-not-to-infrastructure",
      severity: "error",
      comment:
        "Controllers go through a use case (http -> application -> domain); they never touch repositories directly.",
      from: { path: `${MODULE}http/` },
      to: { path: `${MODULE}infrastructure/` },
    },
    {
      name: "shared-domain-no-outer-layers",
      severity: "error",
      comment:
        "The kernel's domain (ids, money, ledger, state machine...) is pure: no I/O, HTTP, auth, jobs or adapters (principles 18, 20).",
      from: { path: "^apps/api/src/shared/domain/", pathNot: "\\.test\\.ts$" },
      to: { path: "^apps/api/src/shared/(infrastructure|http|jobs|idempotency|auth|pagination)/" },
    },
    {
      name: "shared-domain-no-npm",
      severity: "error",
      comment:
        "No third-party runtime package in the kernel's domain (only the shared @drivenet/schemas types).",
      from: { path: "^apps/api/src/shared/domain/", pathNot: "\\.test\\.ts$" },
      to: {
        dependencyTypes: ["npm", "npm-dev", "npm-peer", "npm-optional"],
        pathNot: "(^packages/schemas/|node_modules/@drivenet/)",
      },
    },
    {
      name: "shared-core-framework-free",
      severity: "error",
      comment:
        "Auth/idempotency/job logic depends on ports, not on Fastify or Google SDKs; those live in shared/http and shared/infrastructure (principle 18).",
      from: { path: "^apps/api/src/shared/(auth|idempotency|jobs)/", pathNot: "\\.test\\.ts$" },
      to: { path: "node_modules/(fastify|firebase-admin|@google-cloud|google-auth-library)" },
    },
    {
      name: "firestore-only-in-infrastructure",
      severity: "error",
      comment:
        "Firestore is reached only from infrastructure repositories via the Admin SDK (principle 4).",
      from: { path: "^apps/api/src", pathNot: ["/infrastructure/", "\\.test\\.ts$"] },
      to: { path: "node_modules/(firebase-admin|@google-cloud/firestore)" },
    },
    {
      name: "clients-never-import-backend-sdk",
      severity: "error",
      comment:
        "Web/packages must not bundle server SDKs or secrets handling (principles 2, 4, 15).",
      from: { path: "^(apps/web|apps/mobile-student|packages)/" },
      to: { path: "node_modules/(firebase-admin|@google-cloud)" },
    },
    {
      name: "clients-do-not-import-api",
      severity: "error",
      comment: "Clients depend on the generated contract, not on backend code (principle 1).",
      from: { path: "^(apps/web|apps/mobile-student|packages)/" },
      to: { path: "^apps/api/" },
    },
    {
      name: "apps-do-not-import-each-other",
      comment: "Apps share code through packages/, so changing one app cannot break another.",
      severity: "error",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
    {
      name: "packages-do-not-import-apps",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "mobile-features-are-independent",
      comment:
        "A feature can change or go without touching its neighbours; shared code moves out of features/.",
      severity: "error",
      from: { path: "^apps/mobile-student/src/features/([^/]+)/" },
      to: {
        path: "^apps/mobile-student/src/features/",
        pathNot: "^apps/mobile-student/src/features/$1/",
      },
    },
    {
      name: "mobile-shared-not-to-features",
      comment: "data/ is left out: its sample content is typed by the feature that shows it.",
      severity: "error",
      from: {
        path: "^apps/mobile-student/src/(components|lib|theme|state|services|hooks|navigation|providers)/",
      },
      to: { path: "^apps/mobile-student/src/features/" },
    },
    {
      name: "mobile-domain-is-pure",
      comment: "Rules of a feature run without a screen (principle 20).",
      severity: "error",
      from: { path: "^apps/mobile-student/src/features/[^/]+/domain/", pathNot: "\\.test\\.ts$" },
      to: { path: "node_modules/(react|react-native|expo[^/]*)/" },
    },
    {
      name: "mobile-features-not-import-app-routes",
      severity: "error",
      comment: "app/ only wires routes; src/features/<name> stays reusable (FE base).",
      from: { path: "^apps/mobile-student/src/features/" },
      to: { path: "^apps/mobile-student/app/" },
    },
    {
      name: "web-features-not-import-app-routes",
      severity: "error",
      comment: "app/ only wires; features/<name> is reusable on mobile (FE base).",
      from: { path: "^apps/web/features/" },
      to: { path: "^apps/web/app/" },
    },
  ],
  options: {
    tsConfig: { fileName: "tsconfig.base.json" },
    doNotFollow: { path: "node_modules" },
    exclude: { path: ["\\.next/", "dist/", "generated/"] },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
      mainFields: ["module", "main", "types"],
    },
  },
};
