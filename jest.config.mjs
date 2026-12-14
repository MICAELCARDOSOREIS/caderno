import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  dir: "./",
});

/** @type {import("jest").Config} */
const customConfig = {
  testEnvironment: "<rootDir>/jest.jsdom-environment.cjs",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testPathIgnorePatterns: [
    "<rootDir>/node_modules/",
    "<rootDir>/.next/",
    "<rootDir>/e2e/",
    ...(process.env.CADERNO_SQL_TESTS === "1" ? [] : ["\\.sql\\.test\\.ts$"]),
  ],
  maxWorkers: 2,
  testTimeout: 15000,
};

export default async function jestConfig() {
  const config = await createJestConfig(customConfig)();
  const esmPackages = "geist|web-push|https-proxy-agent|agent-base|proxy-agent-negotiate";
  config.transformIgnorePatterns = [
    `/node_modules/(?!.pnpm)(?!(${esmPackages})/)`,
    `/node_modules/.pnpm/(?!(${esmPackages})@)`,
    "^.+\\.module\\.(css|sass|scss)$",
  ];
  return config;
}
