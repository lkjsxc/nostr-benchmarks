import { install } from './common.js';
import { openSnort } from './snort-client.js';
import { openSnortWasmOptimizer } from './snort-wasm-verifier.js';

install({
  openVerifier: async () => ({ verifyBatch: (await openSnortWasmOptimizer()).batchVerify }),
  open: async (url, signer) => openSnort([url], signer, await openSnortWasmOptimizer())
});
