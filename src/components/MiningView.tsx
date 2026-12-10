import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  ExternalLink,
  HardDrive,
  Layers,
  Loader2,
  Pickaxe,
  Play,
  Radio,
  RefreshCw,
  Search,
  Server,
  Square,
  Trash2,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import type {
  ColocatedMiner,
  HashpowerOrder,
  HashpowerOrderPaymentMethod,
  MarketplaceRatesPayload,
  MiningCoin,
  MiningNetworkPayload,
  MiningRig,
  MiningWorkerLiveStats,
} from '../types/trading';
import {
  formatHashrate,
  formatMoney,
  MINING_COINS,
  MINING_POOLS,
  timeAgo,
} from '../data/catalog';

interface MiningViewProps {
  rigs: MiningRig[];
  colocatedMiners: ColocatedMiner[];
  hashpowerOrders: HashpowerOrder[];
  earningsBalanceUsd: number;
  miningPrices: Record<string, number>;
  onCreateRig: (params: {
    rigName: string;
    coin: MiningCoin;
    mode: 'solo' | 'pool';
    poolId: string;
    hashrateTh: number;
    powerWatts: number;
  }) => Promise<void>;
  onToggleRig: (rig: MiningRig) => Promise<void>;
  onDeleteRig: (rigId: string) => Promise<void>;
  onLeaseColocatedHashpower: (params: {
    miner: ColocatedMiner;
    mode: 'pool' | 'solo';
    walletAddress: string;
    hashrate: number;
    hashrateUnit: string;
    durationHours: number;
    totalUsd: number;
    paymentMethod: HashpowerOrderPaymentMethod;
    txHash: string;
  }) => Promise<void>;
  onSubmitMarketplaceOrder: (params: {
    provider: 'nicehash' | 'mrr';
    coin: MiningCoin;
    mode: 'pool' | 'solo';
    walletAddress: string;
    hashrate: number;
    hashrateUnit: string;
    durationHours: number;
    estimatedTotalUsd: number;
    poolId: string;
    powerWatts: number;
  }) => Promise<{ externalOrderId: string; stratumHost: string; stratumPort: number }>;
  onSubmitOrderTxHash: (orderId: string, txHash: string) => Promise<void>;
  onCancelHashpowerOrder: (orderId: string) => Promise<void>;
  onBack: () => void;
}

interface RealStratumEndpoint {
  poolHost: string;
  poolPort: number;
  poolLabel: string;
  soloHost: string;
  soloPort: number;
  soloLabel: string;
  algo: string;
  minerApp: string;
  minerUrl: string;
}

const REAL_STRATUM_MAP: Record<MiningCoin, RealStratumEndpoint> = {
  XMR: {
    poolHost: 'gulf.moneroocean.stream',
    poolPort: 10128,
    poolLabel: 'MoneroOcean Pool (auto-payout)',
    soloHost: 'de.monero.herominers.com',
    soloPort: 1111,
    soloLabel: 'HeroMiners XMR Solo',
    algo: 'RandomX',
    minerApp: 'XMRig',
    minerUrl: 'https://xmrig.com/download',
  },
  ETC: {
    poolHost: 'etc.2miners.com',
    poolPort: 1010,
    poolLabel: '2Miners ETC Pool',
    soloHost: 'solo-etc.2miners.com',
    soloPort: 5050,
    soloLabel: '2Miners ETC Solo',
    algo: 'Etchash',
    minerApp: 'lolMiner',
    minerUrl: 'https://github.com/Lolliedieb/lolMiner-releases/releases',
  },
  KAS: {
    poolHost: 'kas.2miners.com',
    poolPort: 2020,
    poolLabel: '2Miners KAS Pool',
    soloHost: 'solo-kas.2miners.com',
    soloPort: 7070,
    soloLabel: '2Miners KAS Solo',
    algo: 'kHeavyHash',
    minerApp: 'BzMiner',
    minerUrl: 'https://github.com/bzminer/bzminer/releases',
  },
  ZEC: {
    poolHost: 'zec.2miners.com',
    poolPort: 1010,
    poolLabel: '2Miners ZEC Pool',
    soloHost: 'solo-zec.2miners.com',
    soloPort: 9090,
    soloLabel: '2Miners ZEC Solo',
    algo: 'Equihash',
    minerApp: 'lolMiner',
    minerUrl: 'https://github.com/Lolliedieb/lolMiner-releases/releases',
  },
  BTC: {
    poolHost: 'mine.ocean.xyz',
    poolPort: 3334,
    poolLabel: 'OCEAN BTC Pool',
    soloHost: 'solo.ckpool.org',
    soloPort: 3333,
    soloLabel: 'Solo CKPool BTC',
    algo: 'SHA-256',
    minerApp: 'ASIC / Bitaxe',
    minerUrl: 'https://bitaxe.org',
  },
  LTC: {
    poolHost: 'us.litecoinpool.org',
    poolPort: 3333,
    poolLabel: 'LitecoinPool',
    soloHost: 'ltc.solopool.org',
    soloPort: 8006,
    soloLabel: 'SoloPool LTC',
    algo: 'Scrypt',
    minerApp: 'Scrypt ASIC',
    minerUrl: 'https://www.litecoinpool.org/help',
  },
};

const WALLET_STORAGE_KEY = 'smarttracker_mining_wallets_v1';

function loadSavedWallets(): Partial<Record<MiningCoin, string>> {
  try {
    const raw = localStorage.getItem(WALLET_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<MiningCoin, string>>;
  } catch {
    return {};
  }
}

function saveWalletForCoin(coin: MiningCoin, address: string) {
  try {
    const curr = loadSavedWallets();
    curr[coin] = address;
    localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(curr));
  } catch {
    // ignore storage quota errors
  }
}

function formatLargeHashrate(hps: number): string {
  if (!hps || hps <= 0) return '--';
  if (hps >= 1e18) return `${(hps / 1e18).toFixed(2)} EH/s`;
  if (hps >= 1e15) return `${(hps / 1e15).toFixed(2)} PH/s`;
  if (hps >= 1e12) return `${(hps / 1e12).toFixed(2)} TH/s`;
  if (hps >= 1e9) return `${(hps / 1e9).toFixed(2)} GH/s`;
  if (hps >= 1e6) return `${(hps / 1e6).toFixed(2)} MH/s`;
  if (hps >= 1e3) return `${(hps / 1e3).toFixed(1)} kH/s`;
  return `${hps.toFixed(0)} H/s`;
}

function formatBlockEta(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return '--';
  if (days < 1 / 24) return `${Math.max(1, Math.round(days * 24 * 60))} mins`;
  if (days < 1) return `${(days * 24).toFixed(1)} hrs`;
  if (days < 365) return `${days.toFixed(1)} days`;
  return `${(days / 365).toFixed(1)} yrs`;
}

export function MiningView({
  rigs,
  colocatedMiners,
  hashpowerOrders,
  earningsBalanceUsd,
  miningPrices,
  onCreateRig,
  onToggleRig,
  onDeleteRig,
  onLeaseColocatedHashpower,
  onSubmitMarketplaceOrder,
  onSubmitOrderTxHash,
  onCancelHashpowerOrder,
  onBack,
}: MiningViewProps) {
  const [tab, setTab] = useState<'mine' | 'orders' | 'network' | 'worker'>('mine');
  const [hashSource, setHashSource] = useState<'marketplace' | 'colocated' | 'own'>('marketplace');
  const [mpProvider, setMpProvider] = useState<'nicehash' | 'mrr'>('nicehash');
  const [miningMode, setMiningMode] = useState<'pool' | 'solo'>('pool');
  const [selectedCoin, setSelectedCoin] = useState<MiningCoin>('BTC');
  const [savedWallets, setSavedWallets] = useState<Partial<Record<MiningCoin, string>>>(() =>
    loadSavedWallets()
  );
  const [payoutWallet, setPayoutWallet] = useState(() => loadSavedWallets().BTC || '');
  const [hashrate, setHashrate] = useState(120);
  const [durationHours, setDurationHours] = useState(24);
  const [selectedMinerId, setSelectedMinerId] = useState<string>('');
  const [leasePaymentMethod, setLeasePaymentMethod] =
    useState<HashpowerOrderPaymentMethod>('usdt_bep20');
  const [leaseTxHash, setLeaseTxHash] = useState('');
  const [kwhCost] = useState(0.08);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [showExternalHelp, setShowExternalHelp] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const [orderTxDrafts, setOrderTxDrafts] = useState<Record<string, string>>({});
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);

  const [network, setNetwork] = useState<MiningNetworkPayload | null>(null);
  const [netLoading, setNetLoading] = useState(true);
  const [marketplaceRates, setMarketplaceRates] = useState<MarketplaceRatesPayload | null>(null);

  const [lookupCoin, setLookupCoin] = useState<'BTC' | 'ETC' | 'KAS' | 'ZEC' | 'XMR'>('BTC');
  const [lookupMode, setLookupMode] = useState<'pool' | 'solo'>('solo');
  const [walletAddress, setWalletAddress] = useState('');
  const [workerResult, setWorkerResult] = useState<MiningWorkerLiveStats | null>(null);
  const [workerError, setWorkerError] = useState<string | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);

  const [rigLiveStats, setRigLiveStats] = useState<Record<string, MiningWorkerLiveStats>>({});
  const [syncingRigId, setSyncingRigId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadNetworkAndRates = useCallback(async () => {
    setNetLoading(true);
    try {
      const [netRes, mpRes] = await Promise.allSettled([
        fetch('/api/mining/network'),
        fetch('/api/mining/marketplace/rates'),
      ]);
      if (netRes.status === 'fulfilled' && netRes.value.ok) {
        setNetwork((await netRes.value.json()) as MiningNetworkPayload);
      }
      if (mpRes.status === 'fulfilled' && mpRes.value.ok) {
        setMarketplaceRates((await mpRes.value.json()) as MarketplaceRatesPayload);
      }
    } finally {
      setNetLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNetworkAndRates();
    const timer = setInterval(loadNetworkAndRates, 60_000);
    return () => clearInterval(timer);
  }, [loadNetworkAndRates]);

  useEffect(() => {
    if (!rigs.some((r) => r.status === 'active')) return;
    const timer = setInterval(() => setNowMs(Date.now()), 2000);
    return () => clearInterval(timer);
  }, [rigs]);

  const matchingOnlineMiners = useMemo(
    () =>
      colocatedMiners.filter(
        (m) =>
          m.coin === selectedCoin &&
          m.status === 'online' &&
          m.totalHashrate - m.allocatedHashrate > 0
      ),
    [colocatedMiners, selectedCoin]
  );

  const activeColocatedMiner = useMemo(() => {
    if (matchingOnlineMiners.length === 0) return null;
    return (
      matchingOnlineMiners.find((m) => m.id === selectedMinerId) ?? matchingOnlineMiners[0]
    );
  }, [matchingOnlineMiners, selectedMinerId]);

  const maxAllowedHashrate = useMemo(() => {
    const spec = MINING_COINS.find((c) => c.coin === selectedCoin) ?? MINING_COINS[0];
    if (hashSource === 'colocated' && activeColocatedMiner) {
      return Math.max(1, Math.floor(activeColocatedMiner.totalHashrate - activeColocatedMiner.allocatedHashrate));
    }
    return spec.maxHashrate;
  }, [hashSource, activeColocatedMiner, selectedCoin]);

  useEffect(() => {
    if (hashrate > maxAllowedHashrate) {
      setHashrate(maxAllowedHashrate);
    }
  }, [maxAllowedHashrate, hashrate]);

  function handlePickCoin(coin: MiningCoin) {
    const spec = MINING_COINS.find((c) => c.coin === coin);
    setSelectedCoin(coin);
    setActionError(null);
    setActionSuccess(null);
    setPayoutWallet(savedWallets[coin] || '');
    const nextMiners = colocatedMiners.filter(
      (m) => m.coin === coin && m.status === 'online' && m.totalHashrate - m.allocatedHashrate > 0
    );
    if (nextMiners.length > 0) {
      setSelectedMinerId(nextMiners[0].id);
    } else {
      setSelectedMinerId('');
    }
    if (spec) {
      setHashrate(spec.defaultHashrate);
    }
  }

  async function runWorkerLookup(
    coinToQuery: 'BTC' | 'ETC' | 'KAS' | 'ZEC' | 'XMR',
    modeToQuery: 'pool' | 'solo',
    addrToQuery: string
  ) {
    const trimmed = addrToQuery.trim();
    if (!trimmed) {
      setWorkerError('Enter a mainnet mining payout wallet address.');
      return;
    }
    setLookupBusy(true);
    setWorkerError(null);
    setWorkerResult(null);
    try {
      const res = await fetch(
        `/api/mining/worker?coin=${encodeURIComponent(coinToQuery)}&mode=${encodeURIComponent(
          modeToQuery
        )}&address=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as MiningWorkerLiveStats & { error?: string };
      if (!res.ok) {
        setWorkerError(data.error || 'Worker lookup failed.');
      } else {
        setWorkerResult(data);
      }
    } catch {
      setWorkerError('Unable to reach live pool API.');
    } finally {
      setLookupBusy(false);
    }
  }

  async function handlePrimaryMiningAction() {
    const wallet = payoutWallet.trim();
    if (wallet.length < 10) {
      setActionError(`Paste your ${selectedCoin} wallet address to continue.`);
      return;
    }
    setActionError(null);
    setActionSuccess(null);
    setBusy(true);

    try {
      saveWalletForCoin(selectedCoin, wallet);
      setSavedWallets((prev) => ({ ...prev, [selectedCoin]: wallet }));

      const coinSpec = MINING_COINS.find((c) => c.coin === selectedCoin) ?? MINING_COINS[0];
      const matchingPool = MINING_POOLS.find((p) => p.coin === selectedCoin) ?? MINING_POOLS[0];
      const poolId =
        miningMode === 'solo' ? `solo-${selectedCoin.toLowerCase()}` : matchingPool.id;
      const powerWatts = Math.max(
        50,
        Math.round((hashrate / coinSpec.defaultHashrate) * coinSpec.defaultPower)
      );

      if (hashSource === 'marketplace') {
        const res = await onSubmitMarketplaceOrder({
          provider: mpProvider,
          coin: selectedCoin,
          mode: miningMode,
          walletAddress: wallet,
          hashrate,
          hashrateUnit: coinSpec.hashrateUnit,
          durationHours,
          estimatedTotalUsd: marketplaceOrderUsd,
          poolId,
          powerWatts,
        });
        setActionSuccess(
          `Marketplace order ${res.externalOrderId} active on ${res.stratumHost}:${res.stratumPort} pointing to your ${selectedCoin} wallet.`
        );
        return;
      }

      if (hashSource === 'colocated') {
        if (!activeColocatedMiner) {
          setActionError(`No colocated ${selectedCoin} racks are currently online.`);
          return;
        }
        await onLeaseColocatedHashpower({
          miner: activeColocatedMiner,
          mode: miningMode,
          walletAddress: wallet,
          hashrate,
          hashrateUnit: coinSpec.hashrateUnit,
          durationHours,
          totalUsd: colocatedOrderUsd,
          paymentMethod: leasePaymentMethod,
          txHash: leaseTxHash,
        });
        setLeaseTxHash('');
        setActionSuccess(
          `Colocated lease request submitted for ${formatHashrate(hashrate, selectedCoin)} on ${activeColocatedMiner.name}. Track status under Hashpower Orders.`
        );
        return;
      }

      // Own Hardware / Free Tracker
      let endpointMsg = `${activeHost}:${activePort}`;
      try {
        const probeRes = await fetch(
          `/api/mining/stratum-test?coin=${encodeURIComponent(selectedCoin)}&mode=${encodeURIComponent(
            miningMode
          )}`
        );
        if (probeRes.ok) {
          const probe = (await probeRes.json()) as {
            ok?: boolean;
            poolName?: string;
            latencyMs?: number;
          };
          if (probe.ok) {
            endpointMsg = `${probe.poolName} (${probe.latencyMs}ms)`;
          }
        }
      } catch {
        // fallback label
      }

      const shortWallet = `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;
      await onCreateRig({
        rigName: `${selectedCoin} ${miningMode === 'solo' ? 'Solo' : 'Pool'} (${shortWallet})`,
        coin: selectedCoin,
        mode: miningMode,
        poolId,
        hashrateTh: hashrate,
        powerWatts,
      });
      setActionSuccess(
        `Connected wallet ${shortWallet} to ${endpointMsg} in ${miningMode.toUpperCase()} mode.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to start mining action.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncRigPoolBalance(rig: MiningRig) {
    const wallet = savedWallets[rig.coin];
    if (!wallet || rig.coin === 'LTC') return;
    setSyncingRigId(rig.id);
    try {
      const res = await fetch(
        `/api/mining/worker?coin=${encodeURIComponent(rig.coin)}&mode=${encodeURIComponent(
          rig.mode
        )}&address=${encodeURIComponent(wallet)}`
      );
      if (res.ok) {
        const data = (await res.json()) as MiningWorkerLiveStats;
        setRigLiveStats((prev) => ({ ...prev, [rig.id]: data }));
      }
    } finally {
      setSyncingRigId(null);
    }
  }

  const btcStats = network?.coins?.BTC;
  const coinSpec = MINING_COINS.find((c) => c.coin === selectedCoin) ?? MINING_COINS[0];
  const matchingPool = MINING_POOLS.find((p) => p.coin === selectedCoin) ?? MINING_POOLS[0];
  const liveCoinNet = network?.coins?.[selectedCoin];
  const liveCoinPrice = liveCoinNet?.priceUsd || miningPrices[selectedCoin] || 0;
  const stratumMeta = REAL_STRATUM_MAP[selectedCoin];

  const activeHost = miningMode === 'solo' ? stratumMeta.soloHost : stratumMeta.poolHost;
  const activePort = miningMode === 'solo' ? stratumMeta.soloPort : stratumMeta.poolPort;
  const stratumUrl = `stratum+tcp://${activeHost}:${activePort}`;

  const unitFactor =
    coinSpec.hashrateUnit === 'TH/s'
      ? 1e12
      : coinSpec.hashrateUnit === 'GH/s'
      ? 1e9
      : coinSpec.hashrateUnit === 'MH/s'
      ? 1e6
      : 1;
  const workerHps = hashrate * unitFactor;
  const netHps =
    liveCoinNet && liveCoinNet.networkHashrate > 0
      ? liveCoinNet.networkHashrate
      : selectedCoin === 'BTC'
      ? 8e20
      : 1e14;
  const blocksPerDay =
    selectedCoin === 'BTC'
      ? 144
      : selectedCoin === 'KAS'
      ? 86400
      : selectedCoin === 'ETC'
      ? 6600
      : selectedCoin === 'LTC'
      ? 576
      : selectedCoin === 'XMR'
      ? 720
      : 1152;

  const poolFeeMultiplier = miningMode === 'pool' ? 1 - matchingPool.feePct / 100 : 1;
  const estDailyCoin =
    netHps > 0 ? (workerHps / netHps) * blocksPerDay * coinSpec.blockReward * poolFeeMultiplier : 0;
  const estDailyGrossUsd = estDailyCoin * liveCoinPrice;
  const estPowerWatts = Math.max(
    50,
    Math.round((hashrate / coinSpec.defaultHashrate) * coinSpec.defaultPower)
  );
  const estDailyPowerUsd = (estPowerWatts / 1000) * 24 * kwhCost;
  const estDailyNetUsd = estDailyGrossUsd - estDailyPowerUsd;

  const soloBlockValueUsd = coinSpec.blockReward * liveCoinPrice;
  const expectedDaysPerBlock =
    workerHps > 0 && netHps > 0 ? netHps / (workerHps * blocksPerDay) : Number.POSITIVE_INFINITY;

  const mpRate = marketplaceRates?.rates?.[selectedCoin];
  const marketplaceDailyUsd = mpRate ? hashrate * mpRate.usdPerUnitDay : estDailyGrossUsd * 1.05;
  const marketplaceOrderUsd = Number(((marketplaceDailyUsd * durationHours) / 24).toFixed(2));
  const colocatedDailyUsd = activeColocatedMiner
    ? hashrate * activeColocatedMiner.priceUsdPerUnitDay
    : 0;
  const colocatedOrderUsd = Number(((colocatedDailyUsd * durationHours) / 24).toFixed(2));

  const hashPresets = [
    { label: 'Starter', value: Math.min(maxAllowedHashrate, Math.max(1, Math.round(coinSpec.defaultHashrate * 0.5))) },
    { label: 'Standard', value: Math.min(maxAllowedHashrate, coinSpec.defaultHashrate) },
    { label: 'Pro', value: Math.min(maxAllowedHashrate, coinSpec.defaultHashrate * 3) },
    { label: 'Max', value: maxAllowedHashrate },
  ];

  const externalCmd =
    selectedCoin === 'XMR'
      ? `xmrig -o ${activeHost}:${activePort} -u ${
          miningMode === 'solo' ? `solo:${payoutWallet.trim() || 'YOUR_WALLET'}` : payoutWallet.trim() || 'YOUR_WALLET'
        } -p worker01 -a rx/0`
      : `lolMiner --pool ${activeHost}:${activePort} --user ${payoutWallet.trim() || 'YOUR_WALLET'}.worker01`;

  const onlineFleetCount = colocatedMiners.filter(
    (m) => m.status === 'online' && m.totalHashrate - m.allocatedHashrate > 0
  ).length;

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Markets
      </button>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100 tracking-tight">
            Pool &amp; Solo Mining
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Rent instant cloud hashpower, lease colocated mining racks, or connect your own hardware—pointed directly to your wallet.
          </p>
        </div>

        <button
          onClick={loadNetworkAndRates}
          disabled={netLoading}
          className="px-4 py-2 rounded-xl surface-card hover:border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${netLoading ? 'animate-spin' : ''}`} />
          Refresh Stats
        </button>
      </div>

      {/* Mode Switch */}
      <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit overflow-x-auto max-w-full">
        {(
          [
            { key: 'mine', label: 'Mine Now' },
            { key: 'orders', label: `Hashpower Orders (${hashpowerOrders.length})` },
            { key: 'worker', label: 'Wallet Payouts' },
            { key: 'network', label: 'Live Blockchain' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.key
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'mine' && (
        <div className="space-y-5">
          {/* 1-Screen Hashpower & Mining Configurator */}
          <div className="surface-card rounded-2xl p-6 space-y-5">
            {/* Step 0: Hashpower Source */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">
                Choose How Hashpower Is Supplied
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setHashSource('marketplace');
                    setActionError(null);
                    setActionSuccess(null);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                    hashSource === 'marketplace'
                      ? 'border-sky-500/60 bg-sky-500/10'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                      <Cloud className="w-4 h-4 text-sky-400" />
                      Cloud Marketplace
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                      NiceHash / MRR
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Buy live market hashpower via API and route it straight to your wallet.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHashSource('colocated');
                    setActionError(null);
                    setActionSuccess(null);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                    hashSource === 'colocated'
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                      <HardDrive className="w-4 h-4 text-emerald-400" />
                      Colocated Fleet
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                      {onlineFleetCount} Online
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Lease capacity from our hosted ASIC &amp; server racks in USDT, USDC, or PayPal.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHashSource('own');
                    setActionError(null);
                    setActionSuccess(null);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                    hashSource === 'own'
                      ? 'border-amber-500/60 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                      <Pickaxe className="w-4 h-4 text-amber-400" />
                      Own Hardware
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      Free Tracker
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Connect your own ASIC, PC, or Android XMRig worker and sync real pool shares.
                  </p>
                </button>
              </div>
            </div>

            {/* Pool vs Solo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMiningMode('pool')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                  miningMode === 'pool'
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    App Pool Mining
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    Steady Payouts
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Auto-routed to {stratumMeta.poolLabel}. Earn regular proportional rewards.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMiningMode('solo')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                  miningMode === 'solo'
                    ? 'border-amber-500/60 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <Server className="w-4 h-4 text-amber-400" />
                    Solo Mining
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    Full Block ({coinSpec.blockReward} {selectedCoin})
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Auto-routed to {stratumMeta.soloLabel}. Keep 100% of each solved block.
                </p>
              </button>
            </div>

            {/* Coin Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">1. Choose Coin</span>
                <span className="font-mono text-slate-400">
                  {selectedCoin}: ${formatMoney(liveCoinPrice)}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {MINING_COINS.map((c) => (
                  <button
                    key={c.coin}
                    type="button"
                    onClick={() => handlePickCoin(c.coin)}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                      selectedCoin === c.coin
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{c.coin}</div>
                    <div className="text-[11px] text-slate-500 truncate">{c.name}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Wallet Input */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                2. Connect Your {selectedCoin} Wallet Address
              </label>
              <div className="relative">
                <Wallet className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={payoutWallet}
                  onChange={(e) => {
                    setPayoutWallet(e.target.value);
                    if (actionError) setActionError(null);
                  }}
                  placeholder={`Paste your ${selectedCoin} wallet address...`}
                  className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Cloud Marketplace Specific Controls */}
            {hashSource === 'marketplace' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Marketplace Provider &amp; Live Spot Rate
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMpProvider('nicehash')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        mpProvider === 'nicehash'
                          ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      NiceHash {marketplaceRates?.nicehashConfigured ? '· API Live' : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMpProvider('mrr')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        mpProvider === 'mrr'
                          ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      Mining Rig Rentals {marketplaceRates?.mrrConfigured ? '· API Live' : ''}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400">Live Market Rate ({mpRate?.nhAlgo || stratumMeta.algo}): </span>
                    <span className="font-mono text-sky-300 font-semibold">
                      {mpRate && mpRate.liveMarketAvailable
                        ? `$${formatMoney(mpRate.usdPerUnitDay, 4)} / ${coinSpec.hashrateUnit} / day`
                        : 'Fetching live NiceHash market...'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 sm:justify-end">
                    <span className="text-slate-400">Duration:</span>
                    {[24, 72, 168].map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setDurationHours(hrs)}
                        className={`px-2.5 py-1 rounded-lg border font-mono cursor-pointer ${
                          durationHours === hrs
                            ? 'bg-sky-500/20 border-sky-500/50 text-sky-300 font-semibold'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        {hrs === 24 ? '24h' : hrs === 72 ? '3d' : '7d'}
                      </button>
                    ))}
                  </div>
                </div>

                {marketplaceRates &&
                  ((mpProvider === 'nicehash' && !marketplaceRates.nicehashConfigured) ||
                    (mpProvider === 'mrr' && !marketplaceRates.mrrConfigured)) && (
                    <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
                      Live rates are streaming from NiceHash, and server order execution unlocks once you add{' '}
                      <code className="font-mono">
                        {mpProvider === 'nicehash'
                          ? 'NICEHASH_API_KEY, NICEHASH_API_SECRET, NICEHASH_ORG_ID'
                          : 'MRR_API_KEY, MRR_API_SECRET'}
                      </code>{' '}
                      in AI Studio Secrets (Settings &rarr; Secrets in the workspace toolbar, outside the app) or a root <code className="font-mono">.env</code> file. Or switch to <strong>Colocated Fleet</strong> to lease directly right now.
                    </div>
                  )}
              </div>
            )}

            {/* Colocated Fleet Specific Controls */}
            {hashSource === 'colocated' && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Select Colocated {selectedCoin} Miner Rack
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-400">Lease Duration:</span>
                    {[24, 72, 168, 720].map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setDurationHours(hrs)}
                        className={`px-2.5 py-1 rounded-lg border font-mono cursor-pointer ${
                          durationHours === hrs
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-semibold'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        {hrs === 24 ? '24h' : hrs === 72 ? '3d' : hrs === 168 ? '7d' : '30d'}
                      </button>
                    ))}
                  </div>
                </div>

                {matchingOnlineMiners.length === 0 ? (
                  <div className="text-xs text-slate-400 bg-slate-900 border border-slate-800 rounded-lg p-3">
                    No colocated {selectedCoin} miners are online right now. Admins can add or initialize racks in the Creator Admin Console under <strong>Mining Fleet</strong>, or switch to <strong>Cloud Marketplace</strong>.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {matchingOnlineMiners.map((miner) => {
                        const free = Math.max(0, miner.totalHashrate - miner.allocatedHashrate);
                        const selected = activeColocatedMiner?.id === miner.id;
                        return (
                          <button
                            key={miner.id}
                            type="button"
                            onClick={() => setSelectedMinerId(miner.id)}
                            className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                              selected
                                ? 'border-emerald-500/60 bg-emerald-500/10'
                                : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-semibold text-slate-100 truncate">{miner.name}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {miner.facility} · ${miner.priceUsdPerUnitDay}/{coinSpec.hashrateUnit}/day
                            </div>
                            <div className="text-[11px] font-mono text-emerald-400 mt-1">
                              {formatHashrate(free, selectedCoin)} available
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Lease Payment Method
                        </label>
                        <select
                          value={leasePaymentMethod}
                          onChange={(e) =>
                            setLeasePaymentMethod(e.target.value as HashpowerOrderPaymentMethod)
                          }
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                        >
                          <option value="usdt_bep20">USDT (BEP-20 / TRC-20)</option>
                          <option value="usdc">USDC</option>
                          <option value="paypal">PayPal</option>
                          <option value="earnings_balance">
                            Earnings Balance (${formatMoney(earningsBalanceUsd)})
                          </option>
                        </select>
                      </div>
                      {leasePaymentMethod !== 'earnings_balance' && (
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            TxHash / Payment Reference (optional now, can add later)
                          </label>
                          <input
                            type="text"
                            value={leaseTxHash}
                            onChange={(e) => setLeaseTxHash(e.target.value)}
                            placeholder="0x... or PayPal Tx ID"
                            className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Hashrate Selector (Presets + Slider) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-medium text-slate-300">
                  3. Set Your Hashrate
                </span>
                <span className="text-sm font-mono font-bold text-amber-400">
                  {formatHashrate(hashrate, selectedCoin)}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {hashPresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setHashrate(preset.value)}
                    className={`py-2 px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      hashrate === preset.value
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <input
                type="range"
                min={1}
                max={maxAllowedHashrate}
                value={Math.min(hashrate, maxAllowedHashrate)}
                onChange={(e) => setHashrate(parseInt(e.target.value, 10))}
                className="w-full accent-emerald-500"
              />
            </div>

            {/* Live Automatic Projection Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs tabular-nums">
              {miningMode === 'pool' ? (
                <>
                  <div>
                    <div className="text-slate-500 font-sans">Auto Stratum Server</div>
                    <div className="text-xs font-semibold text-emerald-400 mt-1 truncate">
                      {activeHost}:{activePort}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-sans">Est. Daily Output</div>
                    <div className="text-sm font-bold text-slate-100 mt-0.5">
                      {estDailyCoin.toFixed(6)} {selectedCoin} (${formatMoney(estDailyGrossUsd)})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-sans">
                      {hashSource === 'own'
                        ? 'Projected Net / Day'
                        : `${durationHours}h Hashpower Cost`}
                    </div>
                    <div
                      className={`text-sm font-bold mt-0.5 ${
                        hashSource === 'own'
                          ? estDailyNetUsd >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                          : 'text-sky-300'
                      }`}
                    >
                      {hashSource === 'own'
                        ? `${estDailyNetUsd >= 0 ? '+' : '-'}$${formatMoney(Math.abs(estDailyNetUsd))}`
                        : `$${formatMoney(
                            hashSource === 'marketplace' ? marketplaceOrderUsd : colocatedOrderUsd
                          )}`}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="text-slate-500 font-sans">Auto Solo Node</div>
                    <div className="text-xs font-semibold text-amber-400 mt-1 truncate">
                      {activeHost}:{activePort}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-sans">Block Reward</div>
                    <div className="text-sm font-bold text-amber-400 mt-0.5">
                      {coinSpec.blockReward} {selectedCoin} (${formatMoney(soloBlockValueUsd)})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-sans">
                      {hashSource === 'own'
                        ? 'Est. Block Odds'
                        : `${durationHours}h Cost · Odds ~${formatBlockEta(expectedDaysPerBlock)}`}
                    </div>
                    <div className="text-sm font-bold text-slate-100 mt-0.5">
                      {hashSource === 'own'
                        ? `~${formatBlockEta(expectedDaysPerBlock)}`
                        : `$${formatMoney(
                            hashSource === 'marketplace' ? marketplaceOrderUsd : colocatedOrderUsd
                          )}`}
                    </div>
                  </div>
                </>
              )}
            </div>

            {actionError && (
              <div className="text-xs px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
                {actionError}
              </div>
            )}

            {actionSuccess && (
              <div className="text-xs px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionSuccess}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handlePrimaryMiningAction}
              disabled={busy || (hashSource === 'colocated' && !activeColocatedMiner)}
              className={`w-full py-3.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                hashSource === 'marketplace'
                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  : miningMode === 'solo'
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {hashSource === 'marketplace'
                ? `Buy ${formatHashrate(hashrate, selectedCoin)} via ${
                    mpProvider === 'nicehash' ? 'NiceHash' : 'MRR'
                  } ($${formatMoney(marketplaceOrderUsd)})`
                : hashSource === 'colocated'
                ? `Lease ${formatHashrate(hashrate, selectedCoin)} from Hosted Fleet ($${formatMoney(
                    colocatedOrderUsd
                  )})`
                : miningMode === 'solo'
                ? `Start Solo Mining ${selectedCoin}`
                : `Start Pool Mining ${selectedCoin}`}
            </button>
          </div>

          {/* Active & Saved Miners */}
          {rigs.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-400">
                Active Pool &amp; Solo Miners
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {rigs.map((rig) => {
                  const isRunning = rig.status === 'active';
                  const rigCoinSpec = MINING_COINS.find((c) => c.coin === rig.coin) ?? MINING_COINS[0];
                  const rigNet = network?.coins?.[rig.coin];
                  const rigPrice = rigNet?.priceUsd || miningPrices[rig.coin] || 0;
                  const rigUnitFactor =
                    rigCoinSpec.hashrateUnit === 'TH/s'
                      ? 1e12
                      : rigCoinSpec.hashrateUnit === 'GH/s'
                      ? 1e9
                      : rigCoinSpec.hashrateUnit === 'MH/s'
                      ? 1e6
                      : 1;
                  const rigHps = rig.hashrateTh * rigUnitFactor;
                  const rigNetHps =
                    rigNet && rigNet.networkHashrate > 0
                      ? rigNet.networkHashrate
                      : rig.coin === 'BTC'
                      ? 8e20
                      : 1e14;
                  const rigBlocksPerDay =
                    rig.coin === 'BTC'
                      ? 144
                      : rig.coin === 'KAS'
                      ? 86400
                      : rig.coin === 'ETC'
                      ? 6600
                      : rig.coin === 'LTC'
                      ? 576
                      : rig.coin === 'XMR'
                      ? 720
                      : 1152;
                  const elapsedSec =
                    isRunning && rig.startedAt
                      ? Math.max(0, (nowMs - rig.startedAt.toMillis()) / 1000)
                      : 0;
                  const estDailyRateUsd =
                    rigNetHps > 0
                      ? (rigHps / rigNetHps) * rigBlocksPerDay * rigCoinSpec.blockReward * rigPrice
                      : 0;
                  const livePoolYieldUsd =
                    rig.mode === 'pool' ? estDailyRateUsd * (elapsedSec / 86400) : 0;
                  const livePoolData = rigLiveStats[rig.id];
                  const savedAddr = savedWallets[rig.coin];

                  return (
                    <div key={rig.id} className="surface-card rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                            <Pickaxe className={`w-4 h-4 ${isRunning ? 'text-emerald-400' : 'text-slate-500'}`} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-slate-100 truncate">
                                {rig.rigName}
                              </span>
                              <span
                                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase ${
                                  rig.mode === 'solo'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {rig.mode}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                              <Radio className={`w-3 h-3 ${isRunning ? 'text-emerald-400' : 'text-slate-500'}`} />
                              <span>
                                {rig.mode === 'solo'
                                  ? REAL_STRATUM_MAP[rig.coin].soloHost
                                  : REAL_STRATUM_MAP[rig.coin].poolHost}
                              </span>
                              <span>·</span>
                              <span className={isRunning ? 'text-emerald-400' : 'text-slate-500'}>
                                {isRunning ? 'Mining' : 'Paused'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {savedAddr && rig.coin !== 'LTC' && (
                            <button
                              type="button"
                              onClick={() => handleSyncRigPoolBalance(rig)}
                              disabled={syncingRigId === rig.id}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-medium text-emerald-300 cursor-pointer"
                            >
                              {syncingRigId === rig.id ? 'Syncing...' : 'Sync Pool'}
                            </button>
                          )}
                          <button
                            onClick={() => onToggleRig(rig)}
                            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                            aria-label={isRunning ? 'Pause miner' : 'Start miner'}
                          >
                            {isRunning ? (
                              <Square className="w-3.5 h-3.5 text-rose-400" />
                            ) : (
                              <Play className="w-3.5 h-3.5 text-emerald-400" />
                            )}
                          </button>
                          <button
                            onClick={() => onDeleteRig(rig.id)}
                            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                            aria-label="Delete miner"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums pt-2 border-t border-slate-800/80">
                        <div>
                          <div className="text-slate-500 font-sans flex items-center gap-1">
                            <Zap className="w-3 h-3" /> Hashrate
                          </div>
                          <div className="text-slate-200 mt-0.5">
                            {formatHashrate(rig.hashrateTh, rig.coin)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 font-sans">Pool Unpaid</div>
                          <div className="text-slate-200 mt-0.5">
                            {livePoolData
                              ? `${livePoolData.unpaidCoin.toFixed(5)} ${rig.coin}`
                              : '--'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-slate-500 font-sans">
                            {rig.mode === 'solo' ? 'Blocks Found' : 'Projected Session'}
                          </div>
                          <div className="text-emerald-400 mt-0.5">
                            {rig.mode === 'solo'
                              ? `${rig.blocksFound || 0} blk`
                              : `$${formatMoney((rig.totalRewardsUsd || 0) + livePoolYieldUsd, 4)}`}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional External Hardware Sync (collapsed by default) */}
          <div className="surface-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowExternalHelp((v) => !v)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Pickaxe className="w-3.5 h-3.5 text-amber-400" />
                Connecting external ASIC / GPU / Android XMRig hardware? View Stratum details
              </span>
              {showExternalHelp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showExternalHelp && (
              <div className="px-5 pb-5 pt-2 border-t border-slate-800/80 space-y-3 text-xs">
                <p className="text-slate-400">
                  Point external miner hardware or Android Termux/XMRig at the Stratum endpoint below to mine directly into your connected wallet:
                </p>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-emerald-300 break-all">
                  {stratumUrl} · {externalCmd}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(externalCmd);
                      setCopiedCmd(true);
                      setTimeout(() => setCopiedCmd(false), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedCmd ? 'Copied' : 'Copy Stratum Command'}
                  </button>
                  <a
                    href={stratumMeta.minerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5"
                  >
                    {stratumMeta.minerApp}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {hashpowerOrders.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center space-y-2">
              <Layers className="w-6 h-6 text-slate-500 mx-auto" />
              <div className="text-sm font-semibold text-slate-200">No Hashpower Orders Yet</div>
              <p className="text-xs text-slate-400">
                Buy hashpower via NiceHash/MRR or lease capacity from our Colocated Fleet under Mine Now.
              </p>
            </div>
          ) : (
            hashpowerOrders.map((ord) => (
              <div key={ord.id} className="surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{ord.minerName}</div>
                    <div className="text-xs font-mono text-slate-400">
                      {ord.coin} ({ord.mode.toUpperCase()}) · {ord.hashrate} {ord.hashrateUnit} ·{' '}
                      {ord.durationHours}h · {ord.paymentMethod.toUpperCase()}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 break-all mt-0.5">
                      Wallet: {ord.walletAddress}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-base font-bold text-slate-100">${formatMoney(ord.totalUsd)}</div>
                    <div
                      className={`text-xs capitalize font-semibold ${
                        ord.status === 'active'
                          ? 'text-emerald-400'
                          : ord.status === 'canceled'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {ord.status.replace('_', ' ')}
                    </div>
                  </div>
                </div>

                {ord.externalOrderId && (
                  <div className="text-xs font-mono text-sky-300 bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                    Marketplace Order ID: {ord.externalOrderId}
                  </div>
                )}

                {ord.status === 'pending_payment' && (
                  <div className="flex gap-2 flex-wrap">
                    <input
                      type="text"
                      value={orderTxDrafts[ord.id] || ''}
                      onChange={(e) =>
                        setOrderTxDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      placeholder="Paste TxHash or PayPal Transaction ID..."
                      className="flex-1 min-w-[200px] px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      disabled={orderBusyId === ord.id || !(orderTxDrafts[ord.id] || '').trim()}
                      onClick={async () => {
                        setOrderBusyId(ord.id);
                        try {
                          await onSubmitOrderTxHash(ord.id, orderTxDrafts[ord.id] || '');
                        } finally {
                          setOrderBusyId(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Submit Payment Ref
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{ord.createdAt ? timeAgo(ord.createdAt.toMillis()) : 'just now'}</span>
                  {(ord.status === 'pending_payment' || ord.status === 'submitted') && (
                    <button
                      type="button"
                      disabled={orderBusyId === ord.id}
                      onClick={async () => {
                        setOrderBusyId(ord.id);
                        try {
                          await onCancelHashpowerOrder(ord.id);
                        } finally {
                          setOrderBusyId(null);
                        }
                      }}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'worker' && (
        <div className="surface-card rounded-2xl p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Live Wallet Payouts</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Enter your wallet address to view live pool hashrate, active workers, and unpaid rewards.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={lookupCoin}
              onChange={(e) =>
                setLookupCoin(e.target.value as 'BTC' | 'ETC' | 'KAS' | 'ZEC' | 'XMR')
              }
              className="px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-amber-500"
            >
              <option value="BTC">BTC (Solo CKPool)</option>
              <option value="XMR">XMR (Monero)</option>
              <option value="ETC">ETC (2Miners)</option>
              <option value="KAS">KAS (2Miners)</option>
              <option value="ZEC">ZEC (2Miners)</option>
            </select>

            <select
              value={lookupMode}
              onChange={(e) => setLookupMode(e.target.value as 'pool' | 'solo')}
              className="px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-amber-500"
            >
              <option value="pool">Pool</option>
              <option value="solo">Solo</option>
            </select>

            <input
              type="text"
              value={walletAddress}
              onChange={(e) => setWalletAddress(e.target.value)}
              placeholder={`Paste your ${lookupCoin} wallet address...`}
              className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-amber-500"
            />

            <button
              onClick={() => runWorkerLookup(lookupCoin, lookupMode, walletAddress)}
              disabled={lookupBusy}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {lookupBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Check Payouts
            </button>
          </div>

          {workerError && (
            <div className="text-xs px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
              {workerError}
            </div>
          )}

          {workerResult && (
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-sm font-semibold text-slate-100">
                  {workerResult.pool} ·{' '}
                  <span className="font-mono text-xs text-slate-400 break-all">
                    {workerResult.address}
                  </span>
                </div>
                <span className="text-xs font-mono text-emerald-400">
                  {workerResult.workersOnline} online / {workerResult.workersOffline} offline
                </span>
              </div>

              {workerResult.message && (
                <p className="text-xs text-slate-300 font-mono">{workerResult.message}</p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums text-xs">
                <div>
                  <div className="text-slate-500 font-sans">Current Speed</div>
                  <div className="text-base font-bold text-slate-100 mt-1">
                    {formatLargeHashrate(workerResult.currentHashrate)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-sans">24h Avg Speed</div>
                  <div className="text-base font-bold text-slate-200 mt-1">
                    {formatLargeHashrate(workerResult.avgHashrate24h)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-sans">Unpaid Balance</div>
                  <div className="text-base font-bold text-emerald-400 mt-1">
                    {workerResult.unpaidCoin.toFixed(6)} {workerResult.coin}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-sans">Total Paid</div>
                  <div className="text-base font-bold text-amber-400 mt-1">
                    {workerResult.paidCoin.toFixed(4)} {workerResult.coin}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'network' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs text-slate-400">BTC Block Height</div>
              <div className="text-xl font-mono font-bold text-amber-400 tabular-nums mt-1">
                {btcStats?.blockHeight ? `#${btcStats.blockHeight.toLocaleString()}` : '--'}
              </div>
            </div>
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs text-slate-400">BTC Network Hashrate</div>
              <div className="text-xl font-mono font-bold text-slate-100 tabular-nums mt-1">
                {btcStats ? formatLargeHashrate(btcStats.networkHashrate) : '--'}
              </div>
            </div>
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs text-slate-400">Next Diff. Retarget</div>
              <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                {btcStats?.retargetChangePct !== undefined
                  ? `${btcStats.retargetChangePct >= 0 ? '+' : ''}${btcStats.retargetChangePct.toFixed(2)}%`
                  : '--'}
              </div>
            </div>
          </div>

          <div className="surface-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-3 px-4 font-medium">Network</th>
                    <th className="py-3 px-4 font-medium text-right">Spot Price</th>
                    <th className="py-3 px-4 font-medium text-right">Block Height</th>
                    <th className="py-3 px-4 font-medium text-right">Pool / Net Hashrate</th>
                    <th className="py-3 px-4 font-medium text-right">Active Pool Miners</th>
                    <th className="py-3 px-4 font-medium text-right">Mine Now</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {MINING_COINS.map((c) => {
                    const stats = network?.coins?.[c.coin];
                    const price = stats?.priceUsd || miningPrices[c.coin] || 0;
                    return (
                      <tr key={c.coin} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-sans">
                          <span className="font-semibold text-slate-100">{c.coin}</span>{' '}
                          <span className="text-slate-500">· {c.name}</span>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-100">${formatMoney(price)}</td>
                        <td className="py-3 px-4 text-right text-slate-300">
                          {stats?.blockHeight ? stats.blockHeight.toLocaleString() : '--'}
                        </td>
                        <td className="py-3 px-4 text-right text-amber-400">
                          {stats
                            ? formatLargeHashrate(stats.poolHashrate || stats.networkHashrate)
                            : '--'}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-300">
                          {stats?.activeMiners ? stats.activeMiners.toLocaleString() : '--'}
                        </td>
                        <td className="py-3 px-4 text-right font-sans">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                handlePickCoin(c.coin);
                                setMiningMode('pool');
                                setTab('mine');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-semibold cursor-pointer"
                            >
                              Pool
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handlePickCoin(c.coin);
                                setMiningMode('solo');
                                setTab('mine');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-semibold cursor-pointer"
                            >
                              Solo
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {network && network.recentBtcBlocks.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="surface-card rounded-2xl p-5 space-y-3">
                <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  Live Bitcoin Blocks (mempool.space)
                </h3>
                <div className="divide-y divide-slate-800/60 text-xs font-mono">
                  {network.recentBtcBlocks.map((b) => (
                    <div key={b.height} className="py-2 flex items-center justify-between">
                      <span className="text-amber-400 font-semibold">#{b.height.toLocaleString()}</span>
                      <span className="text-slate-400">{b.txCount.toLocaleString()} txs</span>
                      <span className="text-slate-500">{timeAgo(b.timestamp)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="surface-card rounded-2xl p-5 space-y-3">
                <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  Top Global BTC Pools (7d)
                </h3>
                <div className="divide-y divide-slate-800/60 text-xs">
                  {network.topBtcPools.map((p) => (
                    <div key={p.name} className="py-2 flex items-center justify-between">
                      <span className="text-slate-200 font-medium">
                        {p.rank}. {p.name}
                      </span>
                      <span className="font-mono text-emerald-400">{p.blockCount} blocks</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
