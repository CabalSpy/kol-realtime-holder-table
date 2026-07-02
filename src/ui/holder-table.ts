import {
  ago,
  escapeHtml,
  marketCap,
  pct,
  shortWallet,
  sol,
  tokens,
  usd,
} from '../lib/format';
import type { DisplayRow, HolderStore } from '../streams/holder-store';
import type { Position } from '../types/streams';

interface RowEls {
  tr: HTMLTableRowElement;
  rank: HTMLElement;
  avatar: HTMLElement;
  name: HTMLElement;
  badge: HTMLElement;
  bundletag: HTMLElement;
  wr: HTMLElement;
  bal: HTMLElement;
  balago: HTMLElement;
  bought: HTMLElement;
  entrymc: HTMLElement;
  boughtsub: HTMLElement;
  soldcell: HTMLElement;
  realized: HTMLElement;
  hold: HTMLElement;
  upnl: HTMLElement;
  remaining: HTMLElement;
  supply: HTMLElement;
}

interface Row {
  els: RowEls;
  avatarUrl?: string;
  badgeType?: string;
}

/**
 * Renders the merged holder table. Rows are created once and reused; only
 * changed cell text is written, and avatar images are never recreated, so the
 * table never flickers. A 1s tick refreshes only the time columns.
 */
export class HolderTable {
  private readonly tbody: HTMLTableSectionElement;
  private readonly store: HolderStore;
  private readonly rows = new Map<string, Row>();
  private frameScheduled = false;

  constructor(tbody: HTMLTableSectionElement, store: HolderStore) {
    this.tbody = tbody;
    this.store = store;
    window.setInterval(() => this.tickTimes(), 1000);
  }

  /** Ask for a render on the next animation frame (coalesces bursts). */
  schedule(): void {
    if (this.frameScheduled) return;
    this.frameScheduled = true;
    requestAnimationFrame(() => {
      this.frameScheduled = false;
      this.render();
    });
  }

  clear(): void {
    this.rows.clear();
    this.tbody.innerHTML =
      '<tr id="emptyrow"><td colspan="9" class="empty">Enter a mint and connect.</td></tr>';
  }

  private render(): void {
    const list = this.store.displayList();
    const empty = document.getElementById('emptyrow');
    if (list.length === 0) {
      if (!empty) this.clear();
      this.store.dirty.clear();
      return;
    }
    if (empty) empty.remove();

    // Remove orphaned rows (created earlier, no longer in the list) from DOM + map,
    // so stale rank numbers can't linger at the top.
    const wanted = new Set(list.map((row) => this.rowId(row)));
    for (const [id, r] of this.rows) {
      if (!wanted.has(id)) {
        if (r.els.tr.parentNode) r.els.tr.parentNode.removeChild(r.els.tr);
        this.rows.delete(id);
      }
    }

    for (const row of list) {
      const id = this.rowId(row);
      const r = this.ensureRow(id);
      this.updateRow(r, row);
      if (this.store.dirty.has(row.wallet)) {
        r.els.tr.classList.remove('flash');
        void r.els.tr.offsetWidth; // restart the CSS animation
        r.els.tr.classList.add('flash');
      }
    }
    // Reorder DOM to match the sorted list (moves nodes; images are preserved).
    for (const row of list) this.tbody.appendChild(this.rows.get(this.rowId(row))!.els.tr);

    this.store.dirty.clear();
  }

  private tickTimes(): void {
    this.rows.forEach((r, id) => {
      if (id.startsWith('c:')) {
        const [, kol, cw] = id.split(':');
        const ch = this.store.bundleChildren.get(kol)?.get(cw);
        if (ch) r.els.hold.textContent = ago(ch.firstBuyMs);
        return;
      }
      const rec = this.store.holders.get(id);
      if (!rec) return;
      r.els.hold.textContent = ago(rec.firstBuyMs);
      r.els.balago.textContent = '(' + ago(rec.lastActivityMs) + ')';
    });
  }

  private rowId(row: DisplayRow): string {
    return row.kind === 'child' ? `c:${row.parentKol}:${row.wallet}` : row.wallet;
  }

  private ensureRow(id: string): Row {
    const existing = this.rows.get(id);
    if (existing) return existing;

    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="rank"><span class="c-rank"></span></td>' +
      '<td class="addr"><div class="addr-inner"><span class="avatar c-avatar"></span>' +
      '<span><span class="name c-name"></span><span class="c-badge"></span><span class="c-bundletag"></span><span class="wr c-wr"></span></span></div></td>' +
      '<td><div class="cell-main num"><span class="c-bal"></span> <span class="muted c-balago"></span></div></td>' +
      '<td><div class="cell-main"><span class="c-bought num"></span><span class="mc c-entrymc num"></span></div>' +
      '<div class="cell-sub num c-boughtsub"></div></td>' +
      '<td class="c-soldcell"></td>' +
      '<td><span class="c-realized num"></span></td>' +
      '<td><span class="muted num c-hold"></span></td>' +
      '<td><span class="c-upnl num"></span></td>' +
      '<td><span class="c-remaining num"></span><span class="pct green num c-supply"></span></td>';

    const q = <T extends HTMLElement>(sel: string): T => tr.querySelector(sel) as T;
    const els: RowEls = {
      tr,
      rank: q('.c-rank'),
      avatar: q('.c-avatar'),
      name: q('.c-name'),
      badge: q('.c-badge'),
      bundletag: q('.c-bundletag'),
      wr: q('.c-wr'),
      bal: q('.c-bal'),
      balago: q('.c-balago'),
      bought: q('.c-bought'),
      entrymc: q('.c-entrymc'),
      boughtsub: q('.c-boughtsub'),
      soldcell: q('.c-soldcell'),
      realized: q('.c-realized'),
      hold: q('.c-hold'),
      upnl: q('.c-upnl'),
      remaining: q('.c-remaining'),
      supply: q('.c-supply'),
    };
    const row: Row = { els };
    this.rows.set(id, row);
    return row;
  }

  private setAvatar(r: Row, name: string, wallet: string, imageUrl?: string): void {
    const url = imageUrl ?? '';
    if (r.avatarUrl === url) return; // already set — never reload
    r.avatarUrl = url;
    const initial = escapeHtml((name || wallet || '?').charAt(0).toUpperCase());
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.onerror = () => {
        r.els.avatar.textContent = initial;
        r.avatarUrl = '__fallback__';
      };
      r.els.avatar.textContent = '';
      r.els.avatar.appendChild(img);
    } else {
      r.els.avatar.textContent = initial;
    }
  }

  private updateRow(r: Row, row: DisplayRow): void {
    const p: Partial<Position> = row.pos ?? {};
    const e = r.els;
    const isChild = row.kind === 'child';

    const cls = isChild ? 'bundle-child' : row.isBundleParent ? 'bundle-parent' : '';
    if (e.tr.className !== cls) e.tr.className = cls;

    e.rank.textContent = isChild ? '' : String(row.rank);

    const name = row.profile?.name ?? shortWallet(row.wallet);
    this.setAvatar(r, name, row.wallet, row.profile?.image_url);
    if (e.name.textContent !== name) e.name.textContent = name;

    const walletType = row.kind === 'holder' ? row.walletType : undefined;
    if (r.badgeType !== walletType) {
      r.badgeType = walletType;
      e.badge.className = 'c-badge' + (walletType ? ' badge ' + walletType : '');
      e.badge.textContent = walletType ?? '';
    }

    // Bundle tag: parent = "Bundle", child = confidence.
    let tagCls = 'c-bundletag';
    let tagTxt = '';
    if (isChild) {
      const cf = row.confidence ?? 'low';
      tagCls = 'c-bundletag bundletag ' + cf;
      tagTxt = cf + (row.jito ? ' · jito' : '');
    } else if (row.isBundleParent) {
      tagCls = 'c-bundletag bundletag parent';
      tagTxt = 'Bundle';
    }
    if (e.bundletag.className !== tagCls) e.bundletag.className = tagCls;
    if (e.bundletag.textContent !== tagTxt) e.bundletag.textContent = tagTxt;

    const wr = row.kind === 'holder' && row.winRate != null ? Math.round(row.winRate) + '%' : '';
    if (e.wr.textContent !== wr) e.wr.textContent = wr;

    // Balance + last activity (bundle wallets have no balance in this stream).
    if (isChild) {
      e.bal.textContent = '–';
      e.balago.textContent = '';
    } else {
      const bal = this.store.balances.get(row.wallet);
      e.bal.textContent = bal ? sol(bal.amount) : '–';
      e.balago.textContent = '(' + ago(row.lastActivityMs) + ')';
    }

    // Bought (avg MC)
    e.bought.className = 'c-bought num green';
    e.bought.textContent = usd(p.invested_usd);
    e.entrymc.className = 'mc c-entrymc num green-dim';
    e.entrymc.textContent = marketCap(p.entry_market_cap_usd);
    e.boughtsub.textContent = `${p.buy_txn ?? 0} | ${tokens(p.bought_tokens ?? p.peak ?? null)}`;

    // Sold (avg MC) — structure toggles between "0" and full, so replace innerHTML.
    const soldUsd = p.sold_value_usd ?? null;
    const soldTok = p.sold_tokens ?? null;
    const soldHtml = !soldUsd
      ? '<div class="cell-main muted">0</div>'
      : `<div class="cell-main"><span class="red num">${usd(soldUsd)}</span>` +
        `<span class="mc red-dim num">–</span></div><div class="cell-sub num">${p.sell_txn ?? 0} | ${tokens(soldTok)}</div>`;
    if (e.soldcell.innerHTML !== soldHtml) e.soldcell.innerHTML = soldHtml;

    // Realized PnL
    const realized = p.realized_pnl_usd ?? null;
    e.realized.className = 'c-realized num ' + (realized == null ? 'muted' : realized >= 0 ? 'green' : 'red');
    e.realized.textContent = realized == null ? '–' : usd(realized, true);

    // Hold for
    e.hold.textContent = ago(row.firstBuyMs);

    // uPNL (can be negative)
    const upnl = p.unrealized_pnl_usd ?? null;
    e.upnl.className = 'c-upnl num ' + (upnl == null ? 'muted' : upnl >= 0 ? 'green' : 'red');
    e.upnl.textContent = upnl == null ? '–' : usd(upnl, true);

    // Remaining (current value in token, never negative) + supply %
    const remaining = p.remaining_usd ?? null;
    e.remaining.className = 'c-remaining num';
    e.remaining.textContent = remaining == null ? '–' : usd(remaining);
    e.supply.textContent = pct(p.supply_pct);
  }
}
