import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const comparators = {
  lava89lib: { name: 'lava89lib', package: 'lava89lib', unavailable: { verify: 'no public standalone verifier' } },
  'nostr-tools': { name: 'nostr-tools', package: 'nostr-tools' },
  'nostr-tools-wasm': { name: 'nostr-tools (Wasm)', package: 'nostr-tools' },
  ndk: { name: 'NDK', package: '@nostr-dev-kit/ndk' },
  'rx-nostr': { name: 'rx-nostr', package: 'rx-nostr' },
  'rx-nostr-worker': { name: 'rx-nostr (Worker)', package: 'rx-nostr' },
  applesauce: {
    name: 'Applesauce', package: 'applesauce-relay',
    unavailable: { startup: 'RelayPool connects on demand', verify: 'same verifier as nostr-tools' }
  },
  nostrify: {
    name: 'Nostrify', package: '@nostrify/nostrify',
    unavailable: { startup: 'NPool connects on demand', verify: 'same verifier as nostr-tools' }
  },
  snort: { name: 'Snort', package: '@snort/system' },
  'snort-wasm': { name: 'Snort (Wasm)', package: '@snort/system' }
};

export const arms = Object.keys(comparators);

export function packageVersion(name) {
  return JSON.parse(readFileSync(join('node_modules', name, 'package.json'))).version;
}

export const installedVersions = () => Object.fromEntries(arms.map(arm => [arm, packageVersion(comparators[arm].package)]));

export const verifierVersions = () => ({
  rxNostrCryptoVersion: packageVersion('@rx-nostr/crypto'),
  nostrWasmVersion: packageVersion('nostr-wasm'),
  snortWasmVersion: packageVersion('@snort/system-wasm')
});
