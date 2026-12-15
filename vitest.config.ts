import { defineConfig } from 'vitest/config';

// Unit tests only: pure modules (shared/, portal/src/scripts/player-state.ts)
// and the tools/ gates. Browser e2e is out of scope for M0.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'tools/music/tests/**/*.test.js'],
    // Fails a full run when portal/dist is absent, so a built-tree gate can no
    // longer pass by skipping itself. Targeted `vitest run tests/<file>` runs are
    // exempt; those files call requireBuiltTree() themselves. See the file header.
    globalSetup: ['tests/global-setup.ts'],
  },
});
