import { escapeHtml, marketCap, shortWallet } from '../lib/format';
import type { HolderStore } from '../streams/holder-store';

/** Renders the small token summary bar above the table. */
export class TokenBar {
  private readonly el: HTMLElement;
  private readonly store: HolderStore;

  constructor(el: HTMLElement, store: HolderStore) {
    this.el = el;
    this.store = store;
  }

  render(mint: string | null): void {
    const t = this.store.token;
    if (!t) {
      this.el.innerHTML = '<span class="muted">No token loaded.</span>';
      return;
    }
    const parts: string[] = [];
    parts.push(`<span><b>${escapeHtml(t.symbol ?? '—')}</b> ${t.name ? escapeHtml(t.name) : ''}</span>`);
    if (mint) parts.push(`<span class="muted num">${escapeHtml(shortWallet(mint))}</span>`);
    parts.push(`<span>MC <b>${marketCap(t.market_cap_usd)}</b></span>`);
    if (t.pool) parts.push(`<span class="pill">${escapeHtml(t.pool)}</span>`);
    if (t.on_curve != null) {
      const progress = t.bonding_curve_progress != null ? ` ${t.bonding_curve_progress}%` : '';
      parts.push(`<span class="pill">${t.on_curve ? 'on curve' : 'migrated'}${progress}</span>`);
    }
    if (this.store.solPrice > 0) parts.push(`<span class="muted">SOL $${this.store.solPrice.toFixed(2)}</span>`);
    parts.push(`<span class="muted">${this.store.holders.size} holders · ${this.store.messageCount} msg</span>`);
    this.el.innerHTML = parts.join('');
  }
}
