import './styles.css';

import { GatewayClient, type ConnectionStatus } from './lib/gateway';
import { HolderStore } from './streams/holder-store';
import { subscribeAll } from './streams/subscriptions';
import { HolderTable } from './ui/holder-table';
import { TokenBar } from './ui/token-bar';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const apikeyInput = $<HTMLInputElement>('apikey');
const mintInput = $<HTMLInputElement>('mint');
const goBtn = $<HTMLButtonElement>('go');
const clearBtn = $<HTMLButtonElement>('clear');
const statusText = $<HTMLElement>('statustext');
const statusDot = $<HTMLElement>('dot');

const store = new HolderStore();
const table = new HolderTable($<HTMLTableSectionElement>('tbody'), store);
const tokenBar = new TokenBar($<HTMLElement>('tokenbar'), store);

let currentMint: string | null = null;

const gateway = new GatewayClient({
  onStatus: (s) => setStatus(s),
  onMessage: (msg) => {
    if (store.ingest(msg)) {
      tokenBar.render(currentMint);
      table.schedule();
    }
  },
});

function setStatus(status: ConnectionStatus): void {
  const map: Record<ConnectionStatus, { text: string; cls: string }> = {
    disconnected: { text: 'disconnected', cls: '' },
    connecting: { text: 'connecting…', cls: 'wait' },
    connected: { text: 'connected', cls: 'on' },
    error: { text: 'error', cls: 'wait' },
  };
  statusText.textContent = map[status].text;
  statusDot.className = 'dot' + (map[status].cls ? ' ' + map[status].cls : '');
  if (status === 'connected' && currentMint) subscribeAll(gateway, currentMint);
}

function connect(): void {
  const apiKey = apikeyInput.value.trim();
  currentMint = mintInput.value.trim() || null;

  store.reset();
  table.clear();
  tokenBar.render(currentMint);

  gateway.connect(apiKey); // subscribeAll fires once the socket reports "connected"
}

goBtn.addEventListener('click', connect);
clearBtn.addEventListener('click', () => {
  store.reset();
  table.clear();
  tokenBar.render(currentMint);
});
mintInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') connect();
});
apikeyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') connect();
});
