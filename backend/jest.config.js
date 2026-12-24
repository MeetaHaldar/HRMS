/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.test.ts"],
  setupFiles: ["<rootDir>/src/test/env.ts"],
  testTimeout: 30000,
  transform: {
    // ts-jest compiles to CommonJS itself, so it does not inherit the esModuleInterop
    // default that `module: Node16` implies for tsc. Set it explicitly for tests only.
    "^.+\\.ts$": ["ts-jest", { tsconfig: { esModuleInterop: true } }],
  },
};
