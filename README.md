# Real-Time Solana Token Holder Table: KOL, Smart Money & Bundle Detection in TypeScript

A small, framework-free **TypeScript** example that combines three CabalSpy
WebSocket streams into a single live **holder table**:

- **holder** — tracked KOL / smart-money / whale positions in a token (seeded from
  history, then live)
- **bundle** — KOL bundles / side wallets for the token, grouped under their KOL
- **balance** — native SOL balance of tracked wallets, matched by address

The table shows, per wallet: balance, bought (avg MC), sold (avg MC), realized
PnL, hold time, unrealized PnL and remaining value. Bundle wallets appear indented
under their KOL.

## What you enter

Only two things, at the top of the page:

1. **API key** — entered at runtime, kept in memory only.
2. **Token mint** — the Solana token to load.

The gateway URL (`wss://stream.cabalspy.xyz`) is **fixed and not editable** by
design.

## Run it

Requires Node.js 18+.

```bash
npm install
npm run dev      # starts Vite on http://localhost:5173 and opens the browser
```

Enter your API key and a token mint, then click **Connect & load**.

### Other scripts

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # types only, no output
```

## Project layout

```
src/
  config.ts               fixed gateway URL + wallet types (no secrets)
  main.ts                 wires inputs, gateway, store and UI together
  types/streams.ts        typed message shapes for all three streams
  lib/
    gateway.ts            one WebSocket connection, keepalive, typed callbacks
    format.ts             number / time formatting helpers
  streams/
    holder-store.ts       merges holder + balance + bundle into one model
    subscriptions.ts      the subscribe / unsubscribe messages
  ui/
    holder-table.ts       flicker-free DOM-diff table with bundle grouping
    token-bar.ts          token summary bar
  styles.css              dark trading-table styling
```

## How the streams are combined

On **Connect & load**, the app opens one WebSocket and subscribes to all three
streams for the entered mint:

- `holder.solana.<mint>` → an `init` snapshot plus live `holder_update` /
  `position_update` messages.
- `bundle.solana.<mint>` → an `init` snapshot plus live `kol_bundle` updates.
- `balance.solana.*` → an `init` snapshot plus live `balance_update` messages,
  matched to holders by wallet address.

`HolderStore` merges these into one model; `HolderTable` renders it, updating only
changed cells so images never flicker, and refreshing time columns once a second.

## Security note

- **No secrets are committed.** The API key is only read from the input field at
  runtime; there is no key, password, or internal address anywhere in the source.
- `.gitignore` excludes `.env*`, `*.key`, `dist/` and `node_modules/`.
- Before pushing, double-check you did not paste a real key into any file.

## More from CabalSpy

Built on [CabalSpy](https://www.cabalspy.xyz/), the labeled wallet API: 3,400+ KOL and 3,200+ smart money wallets, whales, 546,000+ token deployers, 37,000+ sniper wallets and insider data. [Docs](https://docs.cabalspy.xyz) · [SDKs](https://www.cabalspy.xyz/sdks/) · [KOL API](https://www.cabalspy.xyz/kol-api/) · [Deployer API](https://www.cabalspy.xyz/deployer-api/) · [Sniper API](https://www.cabalspy.xyz/sniper-api/) · [MCP server](https://www.cabalspy.xyz/mcp/) · [Free API key](https://apidashboard.cabalspy.xyz/register)
