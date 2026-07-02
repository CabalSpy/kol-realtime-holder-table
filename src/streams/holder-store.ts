import { toMs } from '../lib/format';
import type {
  BalanceMessage,
  Bundle,
  BundleMessage,
  GenericMessage,
  Holder,
  HolderLite,
  HolderMessage,
  Position,
  Profile,
  TokenInfo,
  WalletType,
} from '../types/streams';

/** A merged holder record used by the table (top-level rows). */
export interface HolderRow {
  wallet: string;
  walletType?: WalletType;
  winRate?: number | null;
  profile?: Profile | null;
  pos: Partial<Position>;
  firstBuyMs?: number | null;
  lastActivityMs?: number | null;
  isBundleParent?: boolean;
}

/** A bundle child row (a side wallet grouped under its KOL). */
export interface ChildRow {
  wallet: string;
  parentKol: string;
  profile?: Profile | null;
  pos: Partial<Position>;
  firstBuyMs?: number | null;
  lastActivityMs?: number | null;
  confidence: Bundle['confidence'];
  jito: boolean;
}

export interface BalanceRow {
  amount: number;
  updatedAt: number;
}

/** A row as consumed by the renderer: either a holder or an indented bundle child. */
export type DisplayRow =
  | (HolderRow & { kind: 'holder'; rank: number })
  | (ChildRow & { kind: 'child' });

export class HolderStore {
  readonly holders = new Map<string, HolderRow>();
  readonly balances = new Map<string, BalanceRow>();
  readonly bundleChildren = new Map<string, Map<string, ChildRow>>(); // kol -> child map
  readonly bundleParents = new Map<string, { confidence: Bundle['confidence']; jito: boolean }>();
  readonly childByWallet = new Map<string, string>(); // child wallet -> kol
  readonly kolProfiles = new Map<string, Profile | null>();

  token: TokenInfo | null = null;
  solPrice = 0;
  messageCount = 0;

  /** Wallets touched since the last render — used for subtle flash + partial updates. */
  readonly dirty = new Set<string>();

  /** Clear everything (called on connect / manual clear). */
  reset(): void {
    this.holders.clear();
    this.balances.clear();
    this.bundleChildren.clear();
    this.bundleParents.clear();
    this.childByWallet.clear();
    this.kolProfiles.clear();
    this.dirty.clear();
    this.token = null;
    this.solPrice = 0;
  }

  /** Route any inbound message to the right handler. Returns true if it changed state. */
  ingest(msg: GenericMessage): boolean {
    this.messageCount++;
    const channel = msg.channel ?? '';
    if (channel === 'holder.solana') {
      this.onHolder(msg as unknown as HolderMessage);
      return true;
    }
    if (channel === 'balance.solana') {
      this.onBalance(msg as unknown as BalanceMessage);
      return true;
    }
    if (channel === 'bundle.solana') {
      this.onBundle(msg as unknown as BundleMessage);
      return true;
    }
    return false;
  }

  // ── Holder stream ─────────────────────────────────────────────────────────
  private onHolder(msg: HolderMessage): void {
    const { event, data } = msg;
    if (data.token) this.setToken(data.token);

    if (event === 'init' && data.holders) {
      for (const h of data.holders) this.upsertHolderFull(h as Holder);
    } else if (event === 'holder_update' && data.holder) {
      this.upsertHolderFull(data.holder);
    } else if (event === 'position_update' && data.holders) {
      for (const h of data.holders) this.upsertHolderPartial(h as HolderLite);
    }
  }

  private upsertHolderFull(h: Holder): void {
    const rec = this.holders.get(h.wallet) ?? { wallet: h.wallet, pos: {} };
    if (h.wallet_type) rec.walletType = h.wallet_type;
    if (h.profile) rec.profile = h.profile;
    if (h.win_rate != null) rec.winRate = h.win_rate;
    if (h.position) this.mergePosition(rec, h.position);
    this.holders.set(h.wallet, rec);
    this.dirty.add(h.wallet);
  }

  private upsertHolderPartial(h: HolderLite): void {
    const rec = this.holders.get(h.wallet) ?? { wallet: h.wallet, pos: {} };
    if (h.wallet_type) rec.walletType = h.wallet_type;
    if (h.win_rate != null) rec.winRate = h.win_rate;
    if (h.position) this.mergePosition(rec, h.position);
    this.holders.set(h.wallet, rec);
    this.dirty.add(h.wallet);
  }

  private mergePosition(rec: { pos: Partial<Position>; firstBuyMs?: number | null; lastActivityMs?: number | null }, p: Position): void {
    rec.pos = { ...rec.pos, ...p };
    if (p.first_buy_at != null) rec.firstBuyMs = toMs(p.first_buy_at);
    if (p.last_activity_at != null) rec.lastActivityMs = toMs(p.last_activity_at);
  }

  private setToken(t: TokenInfo): void {
    this.token = t;
    if (t.market_cap != null && t.market_cap_usd != null && t.market_cap > 0) {
      this.solPrice = t.market_cap_usd / t.market_cap;
    }
  }

  // ── Balance stream ────────────────────────────────────────────────────────
  private onBalance(msg: BalanceMessage): void {
    const { event, data } = msg;
    if (event === 'init' && data.balances) {
      for (const b of data.balances) {
        if (b.wallet && b.balance) {
          this.balances.set(b.wallet, { amount: b.balance.amount, updatedAt: b.balance.updated_at });
          this.dirty.add(b.wallet);
        }
      }
    } else if (event === 'balance_update' && data.wallet && data.balance) {
      this.balances.set(data.wallet, { amount: data.balance.amount, updatedAt: data.balance.updated_at });
      this.dirty.add(data.wallet);
      const rec = this.holders.get(data.wallet);
      if (rec && !rec.profile && data.profile) rec.profile = data.profile;
    }
  }

  // ── Bundle stream ─────────────────────────────────────────────────────────
  private onBundle(msg: BundleMessage): void {
    const { data } = msg;
    if (!Array.isArray(data.bundles)) return;
    if (data.kol_wallet && data.profile) this.kolProfiles.set(data.kol_wallet, data.profile);

    // Snapshot previous child positions so a later (emptier) envelope can't wipe
    // known buy data — mirrors the defensive behaviour of the reference frontend.
    const prevChildPos = new Map<string, Partial<Position>>();
    for (const m of this.bundleChildren.values()) {
      for (const [cw, ch] of m) prevChildPos.set(cw, ch.pos);
    }

    // Determine the KOLs in this envelope and rebuild their child maps.
    const kols = new Set<string>();
    for (const b of data.bundles) {
      const kol = this.bundleKol(b, data.kol_wallet);
      if (kol) kols.add(kol);
    }
    for (const kol of kols) {
      const old = this.bundleChildren.get(kol);
      if (old) for (const cw of old.keys()) this.childByWallet.delete(cw);
      this.bundleChildren.set(kol, new Map());
    }

    for (const b of data.bundles) {
      const kol = this.bundleKol(b, data.kol_wallet);
      if (!kol) continue;
      this.bundleParents.set(kol, { confidence: b.confidence, jito: b.jito_confirmed });
      if (data.profile && !this.kolProfiles.has(kol)) this.kolProfiles.set(kol, data.profile);

      const m = this.bundleChildren.get(kol)!;
      for (const w of b.bundle_wallets) {
        if (w.is_kol || w.address === kol) continue; // KOL keeps its own holder row
        const pos: Partial<Position> = { ...(w.position ?? {}) };
        const prev = prevChildPos.get(w.address);
        if (prev) this.preserveBuyData(pos, prev);
        m.set(w.address, {
          wallet: w.address,
          parentKol: kol,
          profile: w.profile,
          pos,
          firstBuyMs: toMs(pos.first_buy_at),
          lastActivityMs: toMs(pos.last_activity_at),
          confidence: b.confidence,
          jito: b.jito_confirmed,
        });
        this.childByWallet.set(w.address, kol);
        this.dirty.add(w.address);
      }
    }
  }

  private bundleKol(b: Bundle, fallback: string | null): string | null {
    if (b.kol_wallet) return b.kol_wallet;
    const kolMember = b.bundle_wallets.find((w) => w.is_kol);
    return kolMember?.address ?? fallback;
  }

  private preserveBuyData(pos: Partial<Position>, prev: Partial<Position>): void {
    if ((pos.bought_tokens == null || pos.bought_tokens === 0) && prev.bought_tokens) pos.bought_tokens = prev.bought_tokens;
    if ((pos.invested == null || pos.invested === 0) && prev.invested) pos.invested = prev.invested;
    if ((pos.invested_usd == null || pos.invested_usd === 0) && prev.invested_usd) pos.invested_usd = prev.invested_usd;
    if ((pos.peak == null || pos.peak === 0) && prev.peak) pos.peak = prev.peak;
    if ((pos.buy_txn == null || pos.buy_txn === 0) && prev.buy_txn) pos.buy_txn = prev.buy_txn;
    if (pos.entry_market_cap_usd == null && prev.entry_market_cap_usd) pos.entry_market_cap_usd = prev.entry_market_cap_usd;
    if (pos.first_buy_at == null && prev.first_buy_at) pos.first_buy_at = prev.first_buy_at;
  }

  // ── Build the ordered display list (holders sorted, children indented) ──────
  displayList(): DisplayRow[] {
    const top: HolderRow[] = [];
    for (const rec of this.holders.values()) {
      if (!this.childByWallet.has(rec.wallet)) top.push(rec);
    }
    // Bundle parents that aren't holders yet → synthesize an anchor row.
    for (const kol of this.bundleParents.keys()) {
      if (!this.holders.has(kol)) {
        top.push({ wallet: kol, profile: this.kolProfiles.get(kol) ?? null, pos: {} });
      }
    }

    top.sort((a, b) => (b.pos.remaining_usd ?? 0) - (a.pos.remaining_usd ?? 0));

    const out: DisplayRow[] = [];
    let rank = 0;
    for (const rec of top) {
      rank++;
      const isParent = this.bundleParents.has(rec.wallet);
      out.push({ ...rec, kind: 'holder', rank, isBundleParent: isParent });
      if (isParent) {
        const children = this.bundleChildren.get(rec.wallet);
        if (children) {
          const list = Array.from(children.values()).sort(
            (a, b) => (b.pos.remaining_usd ?? 0) - (a.pos.remaining_usd ?? 0),
          );
          for (const ch of list) out.push({ ...ch, kind: 'child' });
        }
      }
    }
    return out;
  }
}
