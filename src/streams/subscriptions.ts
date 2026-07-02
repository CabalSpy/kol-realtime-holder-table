import { WALLET_TYPES } from '../config';
import type { GatewayClient } from '../lib/gateway';

/**
 * Subscribe the three streams that feed the holder tab for one token:
 *  - holder  (positions, seeded from history + live updates)
 *  - bundle  (KOL bundles / side wallets, token-scoped)
 *  - balance (native SOL balance of all tracked wallets; matched by address)
 */
export function subscribeAll(gw: GatewayClient, mint: string): void {
  const walletTypes = [...WALLET_TYPES];
  gw.send({ op: 'subscribe', stream: 'holder', blockchain: 'solana', token: mint, wallet_types: walletTypes });
  gw.send({ op: 'subscribe', stream: 'bundle', blockchain: 'solana', token: mint });
  gw.send({ op: 'subscribe', stream: 'balance', blockchain: 'solana', wallet: '*', wallet_types: walletTypes });
}

export function unsubscribeAll(gw: GatewayClient, mint: string): void {
  gw.send({ op: 'unsubscribe', stream: 'holder', token: mint });
  gw.send({ op: 'unsubscribe', stream: 'bundle', token: mint });
  gw.send({ op: 'unsubscribe', stream: 'balance', wallet: '*' });
}
