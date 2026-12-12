/** @type {import('jest').Config} */
const config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  clearMocks: true,
  // Server entrypoint only wires env + DB + listen; excluded so bootstrap lines do not skew coverage.
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/scripts/**/*.ts'],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      statements: 90,
      branches: 85,
      functions: 90,
      lines: 90,
    },
  },
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: {
          rootDir: '.',
          noUnusedLocals: false,
          noUnusedParameters: false,
        },
      },
    ],
  },
};

module.exports = config;
