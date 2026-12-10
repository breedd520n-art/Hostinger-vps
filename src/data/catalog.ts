import type {
  BrokerPartner,
  MiningCoin,
  MiningCoinSpec,
  MiningPoolSpec,
} from '../types/trading';

export const ASSET_CATALOG: Array<{
  id: string;
  symbol: string;
  shortTicker: string;
  name: string;
  category: 'crypto' | 'forex';
  accentColor: string;
}> = [
  { id: 'btc', symbol: 'BTC / USDT', shortTicker: 'BTC', name: 'Bitcoin', category: 'crypto', accentColor: '#F59E0B' },
  { id: 'eth', symbol: 'ETH / USDT', shortTicker: 'ETH', name: 'Ethereum', category: 'crypto', accentColor: '#38BDF8' },
  { id: 'sol', symbol: 'SOL / USDT', shortTicker: 'SOL', name: 'Solana', category: 'crypto', accentColor: '#A855F7' },
  { id: 'xrp', symbol: 'XRP / USDT', shortTicker: 'XRP', name: 'XRP', category: 'crypto', accentColor: '#06B6D4' },
  { id: 'doge', symbol: 'DOGE / USDT', shortTicker: 'DOGE', name: 'Dogecoin', category: 'crypto', accentColor: '#EAB308' },
  { id: 'ada', symbol: 'ADA / USDT', shortTicker: 'ADA', name: 'Cardano', category: 'crypto', accentColor: '#3B82F6' },
  { id: 'avax', symbol: 'AVAX / USDT', shortTicker: 'AVAX', name: 'Avalanche', category: 'crypto', accentColor: '#F43F5E' },
  { id: 'link', symbol: 'LINK / USDT', shortTicker: 'LINK', name: 'Chainlink', category: 'crypto', accentColor: '#2563EB' },
  { id: 'dot', symbol: 'DOT / USDT', shortTicker: 'DOT', name: 'Polkadot', category: 'crypto', accentColor: '#EC4899' },
  { id: 'matic', symbol: 'MATIC / USDT', shortTicker: 'MATIC', name: 'Polygon', category: 'crypto', accentColor: '#8B5CF6' },
  { id: 'ltc', symbol: 'LTC / USDT', shortTicker: 'LTC', name: 'Litecoin', category: 'crypto', accentColor: '#94A3B8' },
  { id: 'bnb', symbol: 'BNB / USDT', shortTicker: 'BNB', name: 'BNB', category: 'crypto', accentColor: '#FBBF24' },
  { id: 'eur_usd', symbol: 'EUR / USD', shortTicker: 'EUR', name: 'Euro / US Dollar', category: 'forex', accentColor: '#10B981' },
  { id: 'gbp_usd', symbol: 'GBP / USD', shortTicker: 'GBP', name: 'British Pound / US Dollar', category: 'forex', accentColor: '#14B8A6' },
  { id: 'jpy_usd', symbol: 'JPY / USD', shortTicker: 'JPY', name: 'Japanese Yen / US Dollar', category: 'forex', accentColor: '#F43F5E' },
  { id: 'aud_usd', symbol: 'AUD / USD', shortTicker: 'AUD', name: 'Australian Dollar / US Dollar', category: 'forex', accentColor: '#38BDF8' },
  { id: 'cad_usd', symbol: 'CAD / USD', shortTicker: 'CAD', name: 'Canadian Dollar / US Dollar', category: 'forex', accentColor: '#FB923C' },
  { id: 'chf_usd', symbol: 'CHF / USD', shortTicker: 'CHF', name: 'Swiss Franc / US Dollar', category: 'forex', accentColor: '#EF4444' },
  { id: 'nzd_usd', symbol: 'NZD / USD', shortTicker: 'NZD', name: 'New Zealand Dollar / US Dollar', category: 'forex', accentColor: '#22C55E' },
];

export const MINING_COINS: MiningCoinSpec[] = [
  {
    coin: 'BTC',
    name: 'Bitcoin',
    hashrateUnit: 'TH/s',
    defaultHashrate: 120,
    maxHashrate: 5000,
    defaultPower: 3250,
    blockReward: 3.125,
    networkDifficulty: 110000,
    accentColor: '#F59E0B',
  },
  {
    coin: 'ETC',
    name: 'Ethereum Classic',
    hashrateUnit: 'GH/s',
    defaultHashrate: 750,
    maxHashrate: 5000,
    defaultPower: 1450,
    blockReward: 2.56,
    networkDifficulty: 280,
    accentColor: '#8B5CF6',
  },
  {
    coin: 'LTC',
    name: 'Litecoin',
    hashrateUnit: 'MH/s',
    defaultHashrate: 9500,
    maxHashrate: 25000,
    defaultPower: 3420,
    blockReward: 6.25,
    networkDifficulty: 85,
    accentColor: '#38BDF8',
  },
  {
    coin: 'XMR',
    name: 'Monero',
    hashrateUnit: 'H/s',
    defaultHashrate: 45000,
    maxHashrate: 200000,
    defaultPower: 225,
    blockReward: 0.6,
    networkDifficulty: 350000000,
    accentColor: '#F97316',
  },
  {
    coin: 'KAS',
    name: 'Kaspa',
    hashrateUnit: 'GH/s',
    defaultHashrate: 480,
    maxHashrate: 5000,
    defaultPower: 1800,
    blockReward: 184.5,
    networkDifficulty: 120,
    accentColor: '#10B981',
  },
  {
    coin: 'ZEC',
    name: 'Zcash',
    hashrateUnit: 'H/s',
    defaultHashrate: 120000,
    maxHashrate: 300000,
    defaultPower: 1560,
    blockReward: 1.5625,
    networkDifficulty: 95000000,
    accentColor: '#EAB308',
  },
];

export const MINING_POOLS: MiningPoolSpec[] = [
  {
    id: 'foundry-btc',
    name: 'Foundry Stratum Pool',
    coin: 'BTC',
    rewardMethod: 'FPPS',
    feePct: 1.0,
    activeMiners: 18420,
    totalHashrateTh: 14200,
    minPayoutUsd: 5.0,
    description: 'High-frequency SHA-256 pool with proportional share accounting.',
  },
  {
    id: 'etchash-prime',
    name: 'ETChash Prime Pool',
    coin: 'ETC',
    rewardMethod: 'PPLNS',
    feePct: 0.9,
    activeMiners: 9310,
    totalHashrateTh: 18500,
    minPayoutUsd: 1.5,
    description: 'Low-latency Etchash pool optimized for GPU & ASIC workers.',
  },
  {
    id: 'scrypt-relay',
    name: 'Scrypt Relay Pool',
    coin: 'LTC',
    rewardMethod: 'PPS+',
    feePct: 1.5,
    activeMiners: 7140,
    totalHashrateTh: 42000,
    minPayoutUsd: 2.0,
    description: 'Merged Scrypt validation pool with steady interval payouts.',
  },
  {
    id: 'randomx-mesh',
    name: 'RandomX Mesh Pool',
    coin: 'XMR',
    rewardMethod: 'PPLNS',
    feePct: 0.75,
    activeMiners: 12650,
    totalHashrateTh: 840000,
    minPayoutUsd: 1.0,
    description: 'CPU-friendly RandomX pool with low variance reward splits.',
  },
  {
    id: 'kheavy-dag',
    name: 'kHeavyHash DAG Pool',
    coin: 'KAS',
    rewardMethod: 'PPLNS',
    feePct: 1.0,
    activeMiners: 14800,
    totalHashrateTh: 26000,
    minPayoutUsd: 0.5,
    description: 'Fast block-DAG share aggregation with rapid confirmation intervals.',
  },
  {
    id: 'equihash-vault',
    name: 'Equihash Vault Pool',
    coin: 'ZEC',
    rewardMethod: 'PPS',
    feePct: 1.25,
    activeMiners: 4120,
    totalHashrateTh: 620000,
    minPayoutUsd: 1.0,
    description: 'Zero-knowledge Equihash pool with deterministic share rewards.',
  },
];

export const BROKER_PARTNERS: BrokerPartner[] = [
  {
    partnerId: 'bancus-bank',
    partnerName: 'Bancus',
    regulator: 'Decentralized Bank / DeFi',
    assetClasses: 'Crypto Banking & Global Yield',
    bonusPayoutRate: 0.02,
    referralUrl: 'https://go.bancus.io/?ref=FY5TB3LH',
    description: 'Decentralized banking protocols, non-custodial crypto accounts, global cards, and fast digital asset settlements.',
  },
  {
    partnerId: 'kraken-pro',
    partnerName: 'Kraken Pro',
    regulator: 'FinCEN / FCA / VARA',
    assetClasses: 'Spot Crypto & Margin',
    bonusPayoutRate: 0.015,
    referralUrl: 'https://www.kraken.com',
    description: 'Deep USD spot liquidity with direct API orderbook feeds.',
  },
  {
    partnerId: 'oanda-fx',
    partnerName: 'OANDA Global',
    regulator: 'CFTC / NFA / FCA',
    assetClasses: 'Major & Minor Forex',
    bonusPayoutRate: 0.015,
    referralUrl: 'https://www.oanda.com',
    description: 'Institutional forex execution across G10 currency pairs.',
  },
  {
    partnerId: 'interactive-brokers',
    partnerName: 'Interactive Brokers',
    regulator: 'SEC / FINRA / FCA',
    assetClasses: 'Multi-Asset & FX',
    bonusPayoutRate: 0.01,
    referralUrl: 'https://www.interactivebrokers.com',
    description: 'Low-commission multi-currency execution and custody.',
  },
];

export const TERMS_SECTIONS = [
  {
    n: 1,
    title: 'Subscription Tier and Automated Billing',
    body: 'By enrolling in a Smart Trackerv8 Premium tier (Basic at $9.99/mo or $99/yr, Pro at $19.99/mo or $199/yr), you authorize recurring billing after your 72-hour trial period concludes unless canceled prior to renewal.',
  },
  {
    n: 2,
    title: 'Market Signals, Live Execution & Non-Custodial Scope',
    body: 'Technical indicator signals (RSI, EMA, volatility-derived Take Profit and Stop Loss levels), mainnet pool telemetry, and Kraken Spot order routing are provided strictly for active trading workflows and market research. Smart Trackerv8 never takes custody of user deposits.',
  },
  {
    n: 3,
    title: 'Regulated Partner Broker Attribution',
    body: 'Cash-back reward multipliers apply when verified external broker accounts are linked through partner attribution. All real-money trades occur directly on the third-party regulated broker platform under their own terms and KYC compliance.',
  },
  {
    n: 4,
    title: 'AdSense 50/50 Split, Referrals & Reward Payouts',
    body: 'Google AdSense revenue generated on tracked placements is split 50/50 between you and Smart Trackerv8. Verified referrals also earn a 20% commission on converted subscriptions plus bonus month credits. Eligible balances are paid out via USDT, USDC, PayPal, or Direct Deposit (Bank) after standard review.',
  },
  {
    n: 5,
    title: 'Data Integrity & Privacy',
    body: 'User portfolios, trade orders, alerts, and payout preferences are strictly scoped to your authenticated account using Firebase security rules and never exposed publicly.',
  },
];

export function formatMoney(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '--';
  const abs = Math.abs(value);
  const autoDecimals =
    decimals === 2 && abs > 0 && abs < 1 ? 4 : decimals;
  return value.toLocaleString('en-US', {
    minimumFractionDigits: autoDecimals,
    maximumFractionDigits: autoDecimals,
  });
}

export function formatChange(change: number): string {
  return `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
}

export function timeAgo(isoOrMs: string | number | undefined): string {
  if (!isoOrMs) return '';
  const ts = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function formatHashrate(val: number, coin: MiningCoin): string {
  const spec = MINING_COINS.find((c) => c.coin === coin);
  const unit = spec?.hashrateUnit ?? 'TH/s';
  if (unit === 'H/s') {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)} MH/s`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(1)} kH/s`;
    return `${val.toFixed(0)} H/s`;
  }
  if (unit === 'GH/s' && val >= 1000) return `${(val / 1000).toFixed(1)} TH/s`;
  if (unit === 'MH/s' && val >= 1000) return `${(val / 1000).toFixed(1)} GH/s`;
  return `${val.toFixed(0)} ${unit}`;
}

export function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const partA = clean.slice(0, 6).padEnd(6, 'X');
  const partB = clean.slice(-4).padEnd(4, '7');
  return `ST-${partA}-${partB}`;
}
