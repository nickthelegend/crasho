import { fileURLToPath } from 'node:url'
import { realpathSync } from 'node:fs'
const local = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default {
  server: {
    watch: { usePolling: true, interval: 400 },
    // Vite resolves font URLs through the shared node_modules symlink in worktrees.
    fs: {
      allow: [local('.'), local('../backend/sdk/src'), realpathSync(local('node_modules/@fontsource'))],
    },
  },
  base: '/',
  define: { 'process.env.ANCHOR_BROWSER': 'true', global: 'globalThis' },
  resolve: {
    alias: {
      'crasho-tee-verify': local(
        'node_modules/@magicblock-labs/ephemeral-rollups-sdk/lib/access-control/verify.js',
      ),
      '@crasho/sdk': local('../backend/sdk/src/index.ts'),
      // The full MagicBlock barrel includes node-only attestation utilities.
      '@magicblock-labs/ephemeral-rollups-sdk': local('src/online/magicblock.ts'),
      'crasho-router': local('node_modules/@magicblock-labs/ephemeral-rollups-sdk/lib/magic-router.js'),
      'crasho-auth': local(
        'node_modules/@magicblock-labs/ephemeral-rollups-sdk/lib/access-control/auth.js',
      ),
    },
    dedupe: ['@coral-xyz/anchor', '@solana/web3.js', 'buffer', 'tweetnacl', 'bs58'],
  },
  optimizeDeps: {
    include: [
      '@noble/hashes/sha2',
      'crasho-tee-verify',
      'buffer',
      '@coral-xyz/anchor',
      '@solana/web3.js',
      'tweetnacl',
      'crasho-auth',
      'crasho-router',
    ],
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1000 },
}
