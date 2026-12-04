import { install } from './common.js';
import { openSnort } from './snort-client.js';
import { snortOptimizer } from './snort-verifier.js';

install({
  openVerifier: () => ({ verifyBatch: snortOptimizer().batchVerify }),
  open: (url, signer) => openSnort([url], signer, snortOptimizer())
});
