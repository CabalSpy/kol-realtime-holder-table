/**
 * Static configuration.
 *
 * The gateway URL is a PUBLIC endpoint and is intentionally fixed here (not
 * user-editable), exactly as requested. Do NOT put an API key or any secret in
 * this file — the API key is entered at runtime in the UI and only ever kept in
 * memory. Committing a key here would leak it to anyone who clones the repo.
 */
export const GATEWAY_URL = 'wss://stream.cabalspy.xyz';

/** Wallet types this example subscribes to across the streams. */
export const WALLET_TYPES = ['kol', 'smart', 'whale'] as const;
