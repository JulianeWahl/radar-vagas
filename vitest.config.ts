import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    projects: [
      {
        test: {
          name: 'unidade',
          include: ['{apps,packages}/*/src/**/*.test.ts'],
          exclude: ['**/*.banco.test.ts', '**/node_modules/**'],
        },
      },
      {
        test: {
          name: 'banco',
          include: ['apps/api/src/**/*.banco.test.ts'],
          globalSetup: 'apps/api/src/testes/preparar-banco.ts',
          fileParallelism: false,
        },
      },
    ],
  },
});
