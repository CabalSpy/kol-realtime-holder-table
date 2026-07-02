/** Display formatting helpers — mirror the behaviour of the original tester. */

export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return n.toFixed(2);
}

export function compactTokens(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.round(n));
}

export function usd(v: number | null | undefined, signed = false): string {
  if (v == null || !isFinite(v)) return '–';
  const a = Math.abs(v);
  const s = a >= 1000 ? '$' + compact(a) : '$' + a.toFixed(2);
  if (v < 0) return '-' + s;
  if (signed && v > 0) return '+' + s;
  return s;
}

export function marketCap(v: number | null | undefined): string {
  return v == null || !isFinite(v) ? '–' : '$' + compact(v);
}

export function tokens(v: number | null | undefined): string {
  return v == null || !isFinite(v) ? '–' : compactTokens(v);
}

export function sol(v: number | null | undefined): string {
  if (v == null || !isFinite(v)) return '–';
  if (v === 0) return '0';
  if (Math.abs(v) >= 1000) return compactTokens(v);
  return String(Math.round(v * 1000) / 1000);
}

export function pct(v: number | null | undefined): string {
  return v == null || !isFinite(v) ? '' : v.toFixed(2) + '%';
}

export function toMs(v: string | number | null | undefined): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  if (/^\d+$/.test(String(v))) {
    const n = Number(v);
    return n < 1e12 ? n * 1000 : n;
  }
  const t = Date.parse(v);
  return isNaN(t) ? null : t;
}

/** Human "time ago" like 15s / 4m / 2h / 3d. */
export function ago(ts: number | null | undefined): string {
  if (!ts) return '–';
  let ms = Date.now() - ts;
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000);
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h';
  return Math.floor(h / 24) + 'd';
}

export function shortWallet(w: string | null | undefined): string {
  return w ? w.slice(0, 4) + '…' + w.slice(-4) : '?';
}

export function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!),
  );
}
