import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const comparators = {
  lava89lib: { name: 'lava89lib', package: 'lava89lib', unavailable: { verify: 'no public standalone verifier' } },
  'nostr-tools': { name: 'nostr-tools', package: 'nostr-tools' },
  ndk: { name: 'NDK', package: '@nostr-dev-kit/ndk' },
  'rx-nostr': { name: 'rx-nostr', package: 'rx-nostr' },
  'rx-nostr-worker': { name: 'rx-nostr (Worker)', package: 'rx-nostr' },
  applesauce: {
    name: 'Applesauce', package: 'applesauce-relay',
    unavailable: { startup: 'RelayPool connects on demand', verify: 'same verifier as nostr-tools' }
  }
};

export const arms = Object.keys(comparators);

export function packageVersion(name) {
  return JSON.parse(readFileSync(join('node_modules', name, 'package.json'))).version;
}

export const installedVersions = () => Object.fromEntries(arms.map(arm => [arm, packageVersion(comparators[arm].package)]));
