import { NostrSystem } from '@snort/system';
import { signAndVerify } from './common.js';

export async function openSnort(urls, signer, optimizer) {
  const system = new NostrSystem({
    optimizer, checkSigs: true, automaticOutboxModel: false, disableSyncModule: true
  });
  const { pool } = system;
  const ready = new Set();
  let timer, onConnected, onConnectFailed;
  try {
    await system.Init();
    const connected = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error('Snort connection timeout')), 15000);
      onConnected = address => {
        ready.add(address);
        if (ready.size === urls.length) resolve();
      };
      onConnectFailed = address => reject(Error(`Snort failed to connect to ${address}`));
      pool.on('connected', onConnected).on('connectFailed', onConnectFailed);
    });
    await Promise.all([connected, ...urls.map(url => system.ConnectToRelay(url, { read: true, write: true }))]);
  } catch (error) {
    urls.forEach(url => system.DisconnectRelay(url));
    throw error;
  } finally {
    clearTimeout(timer);
    if (onConnected) pool.off('connected', onConnected).off('connectFailed', onConnectFailed);
  }
  const connections = urls.map(url => pool.getConnection(url));
  let nextId = 0;
  return {
    subscribe(filters, handlers) {
      const id = `bench-${++nextId}`;
      const pending = new Set(ready);
      const onEvent = (_address, sub, event) => {
        if (id === sub) handlers.onEvent(event);
      };
      const onEose = (address, sub) => {
        if (id === sub && pending.delete(address) && pending.size === 0) handlers.onEose();
      };
      const onClosed = (sub, reason) => {
        if (id === sub) handlers.onError(Error(reason));
      };
      pool.on('event', onEvent).on('eose', onEose);
      for (const connection of connections) {
        connection.on('closed', onClosed);
        connection.request(['REQ', id, ...filters]);
      }
      return { close() {
        pool.off('event', onEvent).off('eose', onEose);
        for (const connection of connections) {
          connection.off('closed', onClosed);
          connection.closeRequest(id);
        }
      } };
    },
    async publish(template) {
      const event = await signAndVerify(template, signer, optimizer.schnorrVerify);
      const acks = await system.BroadcastEvent(event);
      const acknowledged = new Set(acks.map(ack => ack.relay));
      if (acks.length !== urls.length || !ready.isSubsetOf(acknowledged) ||
          acks.some(ack => !ack.ok || ack.id !== event.id || ack.message !== 'stored')) throw Error('bad OK');
      return event.id;
    },
    close: () => urls.forEach(url => system.DisconnectRelay(url))
  };
}
