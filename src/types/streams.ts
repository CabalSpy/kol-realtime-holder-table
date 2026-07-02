/**
 * Message shapes for the CabalSpy holder, balance and bundle streams.
 * These mirror the fields documented in the OpenAPI YAMLs. Everything that can
 * legitimately be absent is typed as nullable / optional.
 */

export type WalletType = 'kol' | 'smart' | 'whale';

export interface Profile {
  name: string;
  image_url: string;
  twitter: string;
  telegram: string;
  blockchain: string;
  currency: string;
  type: WalletType | null;
  active_hours?: string | null;
}

export interface TokenInfo {
  mint: string;
  symbol?: string | null;
  name?: string | null;
  supply?: number | null;
  decimals?: number | null;
  market_cap?: number | null;
  market_cap_usd?: number | null;
  market_cap_currency?: string | null;
  price?: number | null;
  price_usd?: number | null;
  sol_price_usd?: number | null;
  pool?: string | null;
  on_curve?: boolean | null;
  bonding_curve_progress?: number | null;
}

/** A wallet's position — identical field names across holder and bundle streams. */
export interface Position {
  held: number;
  peak: number;
  bought_tokens: number;
  sold_tokens: number;
  bag_pct: number | null;
  supply_pct: number | null;
  invested: number;
  invested_usd: number | null;
  max_single_buy?: number;
  buy_txn: number;
  sell_txn: number;
  sold_value: number;
  sold_value_usd: number | null;
  sold: boolean;
  realized_pnl_sol: number;
  realized_pnl_usd: number | null;
  entry_market_cap: number | null;
  entry_market_cap_usd: number | null;
  unrealized_pnl_sol: number | null;
  unrealized_pnl_usd: number | null;
  unrealized_pnl_pct: number | null;
  remaining_sol: number | null;
  remaining_usd: number | null;
  first_buy_at: string | null;
  last_activity_at: string | null;
}

// ── Holder stream ───────────────────────────────────────────────────────────

export interface Holder {
  wallet: string;
  wallet_type: WalletType;
  win_rate: number | null;
  profile: Profile | null;
  position: Position;
}

/** position_update carries a lighter holder (no profile). */
export interface HolderLite {
  wallet: string;
  wallet_type: WalletType;
  win_rate?: number | null;
  position: Position;
}

export interface HolderMessage {
  success: boolean;
  channel: 'holder.solana';
  event: 'init' | 'holder_update' | 'position_update';
  data: {
    blockchain: string;
    mint?: string | null;
    wallet_types?: WalletType[];
    holder_count?: number;
    token?: TokenInfo | null;
    holder?: Holder;           // holder_update
    holders?: (Holder | HolderLite)[]; // init / position_update
  };
}

// ── Balance stream ──────────────────────────────────────────────────────────

export interface BalanceValue {
  currency: string;
  amount: number;
  amount_raw: string;
  amount_usd: number | null;
  decimals: number;
  symbol: string;
  name: string;
  previous_amount?: number | null;
  previous_amount_raw?: string | null;
  updated_at: number;
}

export interface BalanceMessage {
  success: boolean;
  channel: 'balance.solana';
  event: 'init' | 'balance_update';
  data: {
    blockchain: string;
    wallet_types?: WalletType[];
    balances?: { wallet: string; profile: Profile | null; balance: BalanceValue }[]; // init
    wallet?: string;           // balance_update
    profile?: Profile | null;  // balance_update
    balance?: BalanceValue;    // balance_update
  };
}

// ── Bundle stream ───────────────────────────────────────────────────────────

export interface BundleWallet {
  address: string;
  is_kol: boolean;
  transaction_type: 'buy' | 'sell';
  signature: string | null;
  fee_lamports?: number | null;
  block_index?: number | null;
  adjacent_to_kol?: boolean | null;
  same_fee?: boolean | null;
  occurrences?: number | null;
  entry_source: 'at_bundle' | 'at_discovery' | null;
  position_source: 'live' | null;
  profile: Profile | null;
  position: Position;
}

export interface Bundle {
  bundle_id: string | null;
  kol_wallet: string;
  confidence: 'low' | 'medium' | 'high' | 'verified';
  jito_confirmed: boolean;
  proof_type: string;
  slot: number | null;
  wallet_count: number;
  proof: string | null;
  verify_hint: string | null;
  detected_at: string | null;
  bundle_wallets: BundleWallet[];
}

export interface BundleMessage {
  success: boolean;
  channel: 'bundle.solana';
  event: 'init' | 'kol_bundle';
  data: {
    blockchain: string;
    kol_wallet: string | null;
    profile: Profile | null;
    token: TokenInfo;
    bundles: Bundle[];
  };
}

/** Any inbound message from the gateway (server acks/errors included). */
export interface GenericMessage {
  success?: boolean;
  channel?: string;
  event?: string;
  type?: string;
  data?: unknown;
}
