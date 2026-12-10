import type { Timestamp } from 'firebase/firestore';

export type AssetCategory = 'crypto' | 'forex';
export type PayoutMethod = 'usdt' | 'usdc' | 'paypal' | 'bank' | 'crypto';
export type SubscriptionStatus = 'trial' | 'active' | 'paused' | 'canceled';
export type SubscriptionTier = 'basic' | 'pro';
export type BillingCycle = 'monthly' | 'annual';
export type PaymentMethod = 'usdt_bep20' | 'usdc' | 'paypal';
export type MiningCoin = 'BTC' | 'ETC' | 'LTC' | 'XMR' | 'KAS' | 'ZEC';

export interface CryptoMarketQuote {
  id: string;
  symbol: string;
  name: string;
  usd: number;
  change_24h: number;
  high_24h: number;
  low_24h: number;
  volume_24h: number;
  market_cap: number;
  sparkline: number[];
}

export interface ForexMarketQuote {
  id: string;
  symbol: string;
  name: string;
  rate: number;
  change_24h: number;
  high_24h: number;
  low_24h: number;
  sparkline: number[];
}

export interface TechnicalSignal {
  id: string;
  assetId: string;
  symbol: string;
  name: string;
  category: AssetCategory;
  side: 'BUY' | 'SELL';
  entry: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  stopLoss: number;
  riskRewardRatio: number;
  confidence: number;
  rsi14: number;
  ema9: number;
  ema21: number;
  note: string;
  createdAt: number;
}

export interface MarketPayload {
  crypto: Record<string, CryptoMarketQuote>;
  forex: Record<string, ForexMarketQuote>;
  miningPrices: Record<string, number>;
  signals: TechnicalSignal[];
  source: 'live' | 'cached' | 'fallback';
  updated: string;
  timestamp: string;
}

export interface CandleBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

export interface MarketDetailPayload {
  candles: CandleBar[];
  asks: OrderBookLevel[];
  bids: OrderBookLevel[];
  source: string;
}

export interface MarketAssetView {
  id: string;
  symbol: string;
  name: string;
  category: AssetCategory;
  price: number;
  change: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  sparkline: number[];
  accentColor: string;
  shortTicker: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  referralCode: string;
  referredByCode: string;
  preferredPayoutMethod: PayoutMethod;
  paypalEmail: string;
  cryptoWalletAddress: string;
  bankDetails?: string;
  paperCashBalance: number;
  watchlist: string[];
  subscriptionStatus: SubscriptionStatus;
  subscriptionTier: SubscriptionTier;
  billingCycle: BillingCycle;
  trialEndDate: string;
  streakMonths: number;
  adRevenueBalanceUsd: number;
  adImpressionsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PortfolioHolding {
  id: string;
  userId: string;
  assetId: string;
  assetSymbol: string;
  assetCategory: AssetCategory;
  quantity: number;
  avgBuyPrice: number;
  updatedAt?: Timestamp;
}

export interface TradeOrder {
  id: string;
  userId: string;
  assetId: string;
  assetSymbol: string;
  assetCategory: AssetCategory;
  side: 'buy' | 'sell';
  orderType: 'market' | 'limit';
  quantity: number;
  price: number;
  totalValue: number;
  status: 'filled' | 'open' | 'canceled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PriceAlert {
  id: string;
  userId: string;
  assetId: string;
  assetSymbol: string;
  targetPrice: number;
  direction: 'above' | 'below';
  triggered: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MiningRig {
  id: string;
  userId: string;
  rigName: string;
  coin: MiningCoin;
  mode: 'solo' | 'pool';
  poolId: string;
  hashrateTh: number;
  powerWatts: number;
  status: 'active' | 'stopped';
  totalRewardsUsd: number;
  blocksFound: number;
  startedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MiningBlock {
  id: string;
  userId: string;
  rigId: string;
  poolId: string;
  coin: MiningCoin;
  blockHeight: number;
  rewardUsd: number;
  rewardCoin: number;
  sharePct: number;
  mode: 'solo' | 'pool';
  foundAt?: Timestamp;
}

export interface PartnerLink {
  id: string;
  userId: string;
  partnerId: string;
  partnerName: string;
  accountId: string;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  totalBonusPaidOut: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdCredit {
  id: string;
  userId: string;
  adUnit: string;
  revenueCents: number;
  userShareCents: number;
  createdAt?: Timestamp;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  email: string;
  amount: number;
  payoutMethod: PayoutMethod;
  destination: string;
  status: 'pending' | 'completed' | 'rejected';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SubscriptionPayment {
  id: string;
  userId: string;
  email: string;
  tier: SubscriptionTier;
  billingCycle: BillingCycle;
  paymentMethod: PaymentMethod;
  amountUsd: number;
  referenceCode: string;
  txHash: string;
  status: 'pending' | 'submitted' | 'confirmed' | 'canceled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReferralRecord {
  id: string;
  referrerCode: string;
  referredUserId: string;
  referredEmail: string;
  status: 'pending' | 'converted';
  commissionUsd: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BrokerPartner {
  partnerId: string;
  partnerName: string;
  regulator: string;
  assetClasses: string;
  bonusPayoutRate: number;
  referralUrl: string;
  description: string;
}

export interface MiningCoinSpec {
  coin: MiningCoin;
  name: string;
  hashrateUnit: string;
  defaultHashrate: number;
  maxHashrate: number;
  defaultPower: number;
  blockReward: number;
  networkDifficulty: number;
  accentColor: string;
}

export interface MiningPoolSpec {
  id: string;
  name: string;
  coin: MiningCoin;
  rewardMethod: string;
  feePct: number;
  activeMiners: number;
  totalHashrateTh: number;
  minPayoutUsd: number;
  description: string;
}

export interface LiveCoinNetworkStats {
  coin: MiningCoin;
  blockHeight: number;
  networkHashrate: number;
  poolHashrate: number;
  activeMiners: number;
  difficulty: number;
  priceUsd: number;
  retargetProgressPct?: number;
  retargetChangePct?: number;
  remainingBlocks?: number;
  source: string;
}

export interface MiningNetworkPayload {
  coins: Record<MiningCoin, LiveCoinNetworkStats>;
  recentBtcBlocks: Array<{
    height: number;
    timestamp: number;
    txCount: number;
    difficulty: number;
  }>;
  topBtcPools: Array<{
    name: string;
    blockCount: number;
    rank: number;
  }>;
  updated: string;
}

export interface MiningWorkerLiveStats {
  found: boolean;
  pool: string;
  coin: string;
  address: string;
  currentHashrate: number;
  avgHashrate24h: number;
  workersOnline: number;
  workersOffline: number;
  unpaidCoin: number;
  paidCoin: number;
  blocksFound: number;
  message?: string;
}

export interface ExchangeOpenOrder {
  txid: string;
  pair: string;
  side: string;
  orderType: string;
  price: number;
  volume: number;
  status: string;
}

export interface ExchangeStatusPayload {
  configured: boolean;
  authorized: boolean;
  exchange: string;
  balances: Record<string, string>;
  openOrders: ExchangeOpenOrder[];
  error?: string;
}

export interface ColocatedMiner {
  id: string;
  name: string;
  facility: string;
  coin: MiningCoin;
  algo: string;
  totalHashrate: number;
  allocatedHashrate: number;
  powerWatts: number;
  priceUsdPerUnitDay: number;
  stratumHost: string;
  stratumPort: number;
  status: 'online' | 'maintenance' | 'offline';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type HashpowerOrderSource =
  | 'marketplace_nicehash'
  | 'marketplace_mrr'
  | 'colocated_fleet';

export type HashpowerOrderPaymentMethod =
  | 'usdt_bep20'
  | 'usdc'
  | 'paypal'
  | 'earnings_balance'
  | 'exchange_api';

export interface HashpowerOrder {
  id: string;
  userId: string;
  email: string;
  source: HashpowerOrderSource;
  minerId: string;
  minerName: string;
  coin: MiningCoin;
  mode: 'pool' | 'solo';
  walletAddress: string;
  hashrate: number;
  hashrateUnit: string;
  durationHours: number;
  totalUsd: number;
  paymentMethod: HashpowerOrderPaymentMethod;
  txHash: string;
  externalOrderId: string;
  status: 'pending_payment' | 'submitted' | 'active' | 'completed' | 'canceled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MarketplaceCoinRate {
  coin: MiningCoin;
  nhAlgo: string;
  btcPerUnitDay: number;
  usdPerUnitDay: number;
  speedText: string;
  minAmountBtc: number;
  minLimit: number;
  liveMarketAvailable: boolean;
}

export interface MarketplaceRatesPayload {
  nicehashConfigured: boolean;
  mrrConfigured: boolean;
  btcPriceUsd: number;
  rates: Record<MiningCoin, MarketplaceCoinRate>;
  updated: string;
}
