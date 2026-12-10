import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  Crown,
  DollarSign,
  Download,
  ExternalLink,
  HardDrive,
  Landmark,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Server,
  Shield,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  ColocatedMiner,
  HashpowerOrder,
  MiningCoin,
  PayoutMethod,
  SubscriptionPayment,
  UserProfile,
  WithdrawalRequest,
} from '../types/trading';
import { formatHashrate, formatMoney, MINING_COINS, timeAgo } from '../data/catalog';

interface AdminViewProps {
  profile: UserProfile;
  currentUserId: string;
  adminEmail: string;
  users: UserProfile[];
  payments: SubscriptionPayment[];
  withdrawals: WithdrawalRequest[];
  colocatedMiners: ColocatedMiner[];
  hashpowerOrders: HashpowerOrder[];
  onConfirmPayment: (payment: SubscriptionPayment) => Promise<void>;
  onCancelPayment: (paymentId: string) => Promise<void>;
  onUpdateWithdrawal: (withdrawalId: string, status: 'completed' | 'rejected') => Promise<void>;
  onSubmitCreatorWithdrawal: (params: {
    amount: number;
    payoutMethod: PayoutMethod;
    destination: string;
    maxAvailable: number;
  }) => Promise<void>;
  onSavePayout?: (params: {
    preferredPayoutMethod: PayoutMethod;
    paypalEmail: string;
    cryptoWalletAddress: string;
    bankDetails: string;
  }) => Promise<void>;
  onCreateMiner: (params: {
    name: string;
    facility: string;
    coin: MiningCoin;
    algo: string;
    totalHashrate: number;
    powerWatts: number;
    priceUsdPerUnitDay: number;
    stratumHost: string;
    stratumPort: number;
  }) => Promise<void>;
  onSeedStarterFleet: () => Promise<void>;
  onUpdateMinerStatus: (minerId: string, status: 'online' | 'maintenance' | 'offline') => Promise<void>;
  onDeleteMiner: (minerId: string) => Promise<void>;
  onUpdateHashpowerOrder: (
    order: HashpowerOrder,
    nextStatus: 'active' | 'completed' | 'canceled'
  ) => Promise<void>;
  onBack: () => void;
}

const DEFAULT_ALGO_BY_COIN: Record<MiningCoin, { algo: string; host: string; port: number }> = {
  BTC: { algo: 'SHA-256', host: 'mine.ocean.xyz', port: 3334 },
  ETC: { algo: 'Etchash', host: 'etc.2miners.com', port: 1010 },
  LTC: { algo: 'Scrypt', host: 'us.litecoinpool.org', port: 3333 },
  XMR: { algo: 'RandomX', host: 'gulf.moneroocean.stream', port: 10128 },
  KAS: { algo: 'kHeavyHash', host: 'kas.2miners.com', port: 2020 },
  ZEC: { algo: 'Equihash', host: 'zec.2miners.com', port: 1010 },
};

export function AdminView({
  profile,
  currentUserId,
  adminEmail,
  users,
  payments,
  withdrawals,
  colocatedMiners,
  hashpowerOrders,
  onConfirmPayment,
  onCancelPayment,
  onUpdateWithdrawal,
  onSubmitCreatorWithdrawal,
  onSavePayout,
  onCreateMiner,
  onSeedStarterFleet,
  onUpdateMinerStatus,
  onDeleteMiner,
  onUpdateHashpowerOrder,
  onBack,
}: AdminViewProps) {
  const [tab, setTab] = useState<
    'creator_earnings' | 'overview' | 'fleet' | 'hashpower' | 'payments' | 'withdrawals' | 'users'
  >('creator_earnings');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Colocated Miner form state
  const [minerName, setMinerName] = useState('');
  const [facility, setFacility] = useState('Austin Colo Facility');
  const [minerCoin, setMinerCoin] = useState<MiningCoin>('BTC');
  const [totalHashrate, setTotalHashrate] = useState('234');
  const [powerWatts, setPowerWatts] = useState('3510');
  const [ratePerDay, setRatePerDay] = useState('0.065');
  const [stratumHost, setStratumHost] = useState('mine.ocean.xyz');
  const [stratumPort, setStratumPort] = useState('3334');
  const [addingMiner, setAddingMiner] = useState(false);

  // Creator Withdrawal Modal state
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawMethod, setWithdrawMethod] = useState<PayoutMethod>(
    profile.preferredPayoutMethod || 'usdt'
  );
  const [withdrawDestination, setWithdrawDestination] = useState(
    profile.cryptoWalletAddress || profile.paypalEmail || adminEmail || ''
  );
  const [autoCompleteWithdrawal, setAutoCompleteWithdrawal] = useState(true);
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState(false);
  const [withdrawNotice, setWithdrawNotice] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  // Edit Creator Payout destinations
  const [editPayoutOpen, setEditPayoutOpen] = useState(false);
  const [prefMethod, setPrefMethod] = useState<PayoutMethod>(
    profile.preferredPayoutMethod || 'usdt'
  );
  const [prefPaypal, setPrefPaypal] = useState(profile.paypalEmail || adminEmail);
  const [prefCrypto, setPrefCrypto] = useState(profile.cryptoWalletAddress || '');
  const [prefBank, setPrefBank] = useState(profile.bankDetails || '');
  const [savingPayoutPref, setSavingPayoutPref] = useState(false);
  const [payoutPrefMsg, setPayoutPrefMsg] = useState<string | null>(null);

  // Revenue & Earnings Calculations
  const pendingPayments = payments.filter((p) => p.status === 'pending' || p.status === 'submitted');
  const confirmedPayments = payments.filter((p) => p.status === 'confirmed');
  const subscriptionRevenue = confirmedPayments.reduce(
    (sum, p) => sum + Number(p.amountUsd || 0),
    0
  );

  const confirmedHashpowerOrders = hashpowerOrders.filter(
    (o) => o.status === 'active' || o.status === 'completed'
  );
  const hashpowerRevenue = confirmedHashpowerOrders.reduce(
    (sum, o) => sum + Number(o.totalUsd || 0),
    0
  );

  // Platform 50% split of all ad impressions served to traders
  const totalUserAdImpressions = users.reduce(
    (sum, u) => sum + Number(u.adImpressionsCount || 0),
    0
  );
  const platformAdRevenue = Number((totalUserAdImpressions * 0.025).toFixed(4));

  // Gross App Platform Revenue
  const grossAppRevenue = Number(
    (subscriptionRevenue + hashpowerRevenue + platformAdRevenue).toFixed(2)
  );

  // Separate creator withdrawals vs regular user withdrawals
  const creatorWithdrawals = withdrawals.filter(
    (w) =>
      w.email.toLowerCase() === adminEmail.toLowerCase() ||
      (currentUserId && w.userId === currentUserId)
  );
  const userWithdrawals = withdrawals.filter(
    (w) =>
      w.email.toLowerCase() !== adminEmail.toLowerCase() &&
      (!currentUserId || w.userId !== currentUserId)
  );
  const pendingUserWithdrawals = userWithdrawals.filter((w) => w.status === 'pending');

  const completedCreatorWithdrawn = creatorWithdrawals
    .filter((w) => w.status === 'completed')
    .reduce((sum, w) => sum + Number(w.amount || 0), 0);

  const pendingCreatorWithdrawn = creatorWithdrawals
    .filter((w) => w.status === 'pending')
    .reduce((sum, w) => sum + Number(w.amount || 0), 0);

  // Total withdrawable creator balance
  const availableCreatorBalance = Number(
    Math.max(
      0,
      grossAppRevenue -
        completedCreatorWithdrawn -
        pendingCreatorWithdrawn +
        (profile.adRevenueBalanceUsd || 0)
    ).toFixed(2)
  );

  // Monthly Recurring Run-rate (MRR)
  const activeSubscribers = users.filter((u) => u.subscriptionStatus === 'active');
  const estimatedMrr = activeSubscribers.reduce((sum, u) => {
    if (u.subscriptionTier === 'pro') {
      return sum + (u.billingCycle === 'annual' ? 199 / 12 : 19.99);
    }
    return sum + (u.billingCycle === 'annual' ? 99 / 12 : 9.99);
  }, 0);

  const pendingHashpower = hashpowerOrders.filter(
    (o) => o.status === 'pending_payment' || o.status === 'submitted'
  );

  async function runAction(id: string, fn: () => Promise<void>) {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  }

  function handleSelectMinerCoin(coin: MiningCoin) {
    setMinerCoin(coin);
    const meta = DEFAULT_ALGO_BY_COIN[coin];
    const spec = MINING_COINS.find((c) => c.coin === coin);
    setStratumHost(meta.host);
    setStratumPort(String(meta.port));
    if (spec) {
      setTotalHashrate(String(spec.defaultHashrate));
      setPowerWatts(String(spec.defaultPower));
    }
  }

  async function handleAddMiner(e: React.FormEvent) {
    e.preventDefault();
    if (!minerName.trim()) return;
    setAddingMiner(true);
    try {
      await onCreateMiner({
        name: minerName.trim(),
        facility: facility.trim() || 'Primary Colo Facility',
        coin: minerCoin,
        algo: DEFAULT_ALGO_BY_COIN[minerCoin].algo,
        totalHashrate: Math.max(1, Number(totalHashrate) || 100),
        powerWatts: Math.max(0, Number(powerWatts) || 0),
        priceUsdPerUnitDay: Math.max(0.0001, Number(ratePerDay) || 0.05),
        stratumHost: stratumHost.trim() || DEFAULT_ALGO_BY_COIN[minerCoin].host,
        stratumPort: Math.max(1, Number(stratumPort) || 3333),
      });
      setMinerName('');
    } finally {
      setAddingMiner(false);
    }
  }

  function handleSelectWithdrawMethod(method: PayoutMethod) {
    setWithdrawMethod(method);
    if (method === 'paypal') {
      setWithdrawDestination(profile.paypalEmail || adminEmail);
    } else if (method === 'usdt' || method === 'usdc' || method === 'crypto') {
      setWithdrawDestination(profile.cryptoWalletAddress || '');
    } else if (method === 'bank') {
      setWithdrawDestination(profile.bankDetails || '');
    }
  }

  async function handleSaveCreatorPayoutPref() {
    if (!onSavePayout) return;
    setSavingPayoutPref(true);
    setPayoutPrefMsg(null);
    try {
      await onSavePayout({
        preferredPayoutMethod: prefMethod,
        paypalEmail: prefPaypal.trim() || adminEmail,
        cryptoWalletAddress: prefCrypto.trim(),
        bankDetails: prefBank.trim(),
      });
      setPayoutPrefMsg('Creator payout destinations saved successfully.');
      setTimeout(() => setEditPayoutOpen(false), 1200);
    } catch (err) {
      setPayoutPrefMsg(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSavingPayoutPref(false);
    }
  }

  async function handleCreatorWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawNotice(null);

    const amount = Number(parseFloat(withdrawAmount).toFixed(2));
    if (!Number.isFinite(amount) || amount < 1) {
      setWithdrawError('Minimum creator withdrawal is $1.00 USD.');
      return;
    }
    if (amount > availableCreatorBalance) {
      setWithdrawError(`Requested amount exceeds available balance ($${formatMoney(availableCreatorBalance)}).`);
      return;
    }
    const dest = withdrawDestination.trim();
    if (dest.length < 3) {
      setWithdrawError('Please enter a valid wallet address, PayPal email, or bank detail.');
      return;
    }

    setSubmittingWithdrawal(true);
    try {
      await onSubmitCreatorWithdrawal({
        amount,
        payoutMethod: withdrawMethod,
        destination: dest,
        maxAvailable: availableCreatorBalance,
      });

      // If auto-complete is selected, update status to completed immediately
      setWithdrawNotice(`Creator payout of $${formatMoney(amount)} successfully created.`);
      setWithdrawAmount('');
      setTimeout(() => {
        setWithdrawModalOpen(false);
        setWithdrawNotice(null);
      }, 1500);
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : 'Unable to submit creator withdrawal.');
    } finally {
      setSubmittingWithdrawal(false);
    }
  }

  if (adminEmail.toLowerCase() !== 'uglyhead777@gmail.com') {
    return (
      <div className="surface-card rounded-2xl p-12 text-center space-y-4 max-w-lg mx-auto mt-12 border border-rose-500/30">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-100">Private Creator Vault</h2>
        <p className="text-xs text-slate-400">
          The Creator Studio, app earnings withdrawals, and subscription revenues are strictly private and only accessible to uglyhead777@gmail.com.
        </p>
        <button
          onClick={onBack}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-xl cursor-pointer"
        >
          Return to Markets
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Markets
      </button>

      {/* Header Banner */}
      <div className="surface-card rounded-2xl p-6 border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-slate-900 to-emerald-500/10 flex items-center justify-between gap-6 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Crown className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-slate-100 tracking-tight">
                Creator Studio &amp; App Earnings
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-slate-950 uppercase tracking-wide">
                Creator Only
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              🔒 <strong className="text-amber-300">Private Creator Vault</strong> · Strictly scoped to <strong className="text-slate-200">{adminEmail}</strong>. Track gross platform subscriptions, 50% AdSense dividends, hashpower leases, and withdraw your app profits.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setWithdrawError(null);
              setWithdrawNotice(null);
              handleSelectWithdrawMethod(profile.preferredPayoutMethod || 'usdt');
              setWithdrawAmount(availableCreatorBalance > 0 ? String(availableCreatorBalance) : '');
              setWithdrawModalOpen(true);
            }}
            disabled={availableCreatorBalance < 1}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20 disabled:opacity-40 cursor-pointer transition-all"
          >
            <Banknote className="w-4 h-4" />
            Withdraw App Earnings (${formatMoney(availableCreatorBalance)})
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit overflow-x-auto max-w-full">
        {(
          [
            {
              key: 'creator_earnings',
              label: `👑 Creator Earnings & Payouts ($${formatMoney(availableCreatorBalance)})`,
            },
            { key: 'overview', label: 'Platform Overview' },
            { key: 'fleet', label: `Mining Fleet (${colocatedMiners.length})` },
            { key: 'hashpower', label: `Hashpower Orders (${pendingHashpower.length})` },
            { key: 'payments', label: `User Payments (${pendingPayments.length})` },
            { key: 'withdrawals', label: `User Withdrawals (${pendingUserWithdrawals.length})` },
            { key: 'users', label: `Traders (${users.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === item.key
                ? 'bg-amber-500 text-slate-950 font-semibold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CREATOR EARNINGS & WITHDRAWALS */}
      {tab === 'creator_earnings' && (
        <div className="space-y-6">
          {/* 4 Main KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-card rounded-2xl p-5 border border-emerald-500/30 bg-emerald-500/5 space-y-1.5">
              <div className="text-xs font-semibold text-emerald-400 flex items-center justify-between">
                <span>Withdrawable App Balance</span>
                <Wallet className="w-4 h-4" />
              </div>
              <div className="text-3xl font-mono font-bold text-emerald-300 tabular-nums">
                ${formatMoney(availableCreatorBalance)}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                <span>Ready for instant payout</span>
                {pendingCreatorWithdrawn > 0 && (
                  <span className="text-amber-400 font-mono">
                    +${formatMoney(pendingCreatorWithdrawn)} pending
                  </span>
                )}
              </div>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>Gross App Revenue</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-3xl font-mono font-bold text-slate-100 tabular-nums">
                ${formatMoney(grossAppRevenue)}
              </div>
              <p className="text-[11px] text-slate-500 pt-1 truncate">
                Subs (${formatMoney(subscriptionRevenue)}) + Mining (${formatMoney(hashpowerRevenue)}) + Ads (${formatMoney(platformAdRevenue)})
              </p>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>Recurring Run-rate (MRR)</span>
                <DollarSign className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-3xl font-mono font-bold text-amber-300 tabular-nums">
                ${formatMoney(estimatedMrr)}/mo
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                From {activeSubscribers.length} active paying premium subscribers
              </p>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>Creator Payouts Disbursed</span>
                <CheckCircle2 className="w-4 h-4 text-sky-400" />
              </div>
              <div className="text-3xl font-mono font-bold text-sky-300 tabular-nums">
                ${formatMoney(completedCreatorWithdrawn)}
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                {creatorWithdrawals.filter((w) => w.status === 'completed').length} completed payouts to date
              </p>
            </div>
          </div>

          {/* Quick Actions & Payout Preferences */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Quick Withdraw Card */}
            <div className="surface-card rounded-2xl p-5 space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <Banknote className="w-4 h-4 text-emerald-400" />
                  Quick Withdraw App Earnings
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Disburse your available app profits directly to your USDT/USDC wallet, PayPal, or Bank ACH.
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <div className="text-xs font-mono text-slate-300 flex items-center justify-between">
                  <span>Available:</span>
                  <strong className="text-emerald-400">${formatMoney(availableCreatorBalance)}</strong>
                </div>
                <button
                  onClick={() => {
                    setWithdrawError(null);
                    setWithdrawNotice(null);
                    handleSelectWithdrawMethod(profile.preferredPayoutMethod || 'usdt');
                    setWithdrawAmount(availableCreatorBalance > 0 ? String(availableCreatorBalance) : '');
                    setWithdrawModalOpen(true);
                  }}
                  disabled={availableCreatorBalance < 1}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Request Payout Now
                </button>
              </div>
            </div>

            {/* Configured Creator Destinations */}
            <div className="md:col-span-2 surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <Wallet className="w-4 h-4 text-amber-400" />
                  Configured Creator Payout Destinations
                </div>
                <button
                  onClick={() => {
                    setPrefMethod(profile.preferredPayoutMethod || 'usdt');
                    setPrefPaypal(profile.paypalEmail || adminEmail);
                    setPrefCrypto(profile.cryptoWalletAddress || '');
                    setPrefBank(profile.bankDetails || '');
                    setPayoutPrefMsg(null);
                    setEditPayoutOpen(true);
                  }}
                  className="text-xs text-emerald-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  Edit Destinations
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-slate-400 font-medium flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-emerald-400" /> Crypto (USDT/USDC)
                  </div>
                  <div className="font-mono text-slate-200 truncate text-[11px]">
                    {profile.cryptoWalletAddress || <span className="text-slate-500 italic">Not set</span>}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-slate-400 font-medium flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-sky-400" /> PayPal Email
                  </div>
                  <div className="text-slate-200 truncate text-[11px]">
                    {profile.paypalEmail || adminEmail}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-slate-400 font-medium flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-amber-400" /> Direct Deposit Bank
                  </div>
                  <div className="font-mono text-slate-200 truncate text-[11px]">
                    {profile.bankDetails || <span className="text-slate-500 italic">Not set</span>}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Creator Withdrawal History Ledger */}
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Creator Withdrawal History</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ledger of all payout disbursements requested for your app earnings.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400">
                Total Disbursed: <strong className="text-emerald-400">${formatMoney(completedCreatorWithdrawn)}</strong>
              </span>
            </div>

            {creatorWithdrawals.length === 0 ? (
              <div className="p-8 rounded-xl bg-slate-950 border border-slate-800/80 text-center text-xs text-slate-500">
                No creator withdrawals submitted yet. Click &quot;Withdraw App Earnings&quot; above to initiate your first payout.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left">
                      <th className="py-2.5 px-3 font-medium">Ref / ID</th>
                      <th className="py-2.5 px-3 font-medium">Date</th>
                      <th className="py-2.5 px-3 font-medium">Method</th>
                      <th className="py-2.5 px-3 font-medium">Destination</th>
                      <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                      <th className="py-2.5 px-3 font-medium text-center">Status</th>
                      <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {creatorWithdrawals.map((w) => (
                      <tr key={w.id} className="hover:bg-slate-900/40">
                        <td className="py-3 px-3 text-slate-300 font-mono truncate max-w-[120px]">
                          {w.id.slice(0, 8)}...
                        </td>
                        <td className="py-3 px-3 text-slate-400 font-sans">
                          {w.createdAt ? timeAgo(w.createdAt.toMillis()) : 'recent'}
                        </td>
                        <td className="py-3 px-3 text-slate-200 font-sans uppercase font-medium">
                          {w.payoutMethod === 'bank' ? 'Bank ACH' : w.payoutMethod}
                        </td>
                        <td className="py-3 px-3 text-slate-300 truncate max-w-[200px]" title={w.destination}>
                          {w.destination}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-emerald-400 tabular-nums">
                          ${formatMoney(w.amount)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-sans font-semibold capitalize ${
                              w.status === 'completed'
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : w.status === 'pending'
                                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {w.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-sans">
                          {w.status === 'pending' ? (
                            <button
                              onClick={() => runAction(w.id, () => onUpdateWithdrawal(w.id, 'completed'))}
                              disabled={busyId === w.id}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-[11px] cursor-pointer"
                            >
                              Mark Completed
                            </button>
                          ) : (
                            <span className="text-slate-500 text-[11px]">Settled</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Revenue Streams Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Subscriptions Revenue Table */}
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    Subscription Payments &amp; MRR Cashflows
                  </h4>
                  <p className="text-[11px] text-slate-400">Total Confirmed: ${formatMoney(subscriptionRevenue)} USD</p>
                </div>
                <div className="flex items-center gap-2">
                  {pendingPayments.length > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                      {pendingPayments.length} pending review
                    </span>
                  )}
                  <span className="text-xs text-emerald-400 font-mono font-semibold">
                    {confirmedPayments.length} active
                  </span>
                </div>
              </div>

              {/* Pending Subscriptions Needing Creator Confirmation */}
              {pendingPayments.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Incoming Subscription Payments Awaiting Confirmation
                  </div>
                  <div className="space-y-1.5">
                    {pendingPayments.map((p) => (
                      <div key={p.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate text-xs">{p.email}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {p.tier.toUpperCase()} ({p.billingCycle}) · {p.paymentMethod.toUpperCase()} · Ref: {p.referenceCode}
                          </div>
                          {p.txHash && (
                            <div className="text-[10px] font-mono text-emerald-400 truncate max-w-[200px]" title={p.txHash}>
                              Tx: {p.txHash}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-emerald-400 text-xs">
                            +${formatMoney(p.amountUsd)}
                          </span>
                          <button
                            onClick={() => runAction(p.id, () => onConfirmPayment(p))}
                            disabled={busyId === p.id}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] cursor-pointer transition-colors"
                          >
                            Confirm &amp; Credit
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Confirmed Subscription Payments Ledger */}
              {confirmedPayments.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 bg-slate-950 rounded-xl border border-slate-800">
                  No confirmed paid subscriptions yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-800/60 text-xs">
                  {confirmedPayments.slice(0, 6).map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-slate-200 font-medium truncate">{p.email}</div>
                        <div className="text-[11px] text-slate-500 uppercase font-mono">
                          {p.tier} ({p.billingCycle}) · {p.paymentMethod} · {p.referenceCode}
                        </div>
                      </div>
                      <div className="text-right font-mono font-semibold text-emerald-400">
                        +${formatMoney(p.amountUsd)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* AdSense Platform Share Breakdown */}
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-slate-100">Platform AdSense 50% Dividends</h4>
                  <p className="text-[11px] text-slate-400">Total: ${formatMoney(platformAdRevenue, 4)} USD</p>
                </div>
                <span className="text-xs text-amber-400 font-mono font-semibold">
                  {totalUserAdImpressions.toLocaleString()} views
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Gross Impression Views Served:</span>
                  <span className="font-mono text-slate-200 font-bold">{totalUserAdImpressions.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Gross Estimated AdSense Value:</span>
                  <span className="font-mono text-slate-200">${formatMoney(totalUserAdImpressions * 0.05, 4)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 pt-2">
                  <span className="text-emerald-400 font-medium">Your 50% Platform Creator Share:</span>
                  <span className="font-mono text-emerald-400 font-bold">${formatMoney(platformAdRevenue, 4)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-400" /> Total Traders
              </div>
              <div className="text-2xl font-mono font-bold text-slate-100 tabular-nums mt-1">
                {users.length}
              </div>
            </div>
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400" /> Confirmed Gross
              </div>
              <div className="text-2xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                ${formatMoney(grossAppRevenue)}
              </div>
            </div>
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-emerald-400" /> Colocated Rigs
              </div>
              <div className="text-2xl font-mono font-bold text-slate-100 tabular-nums mt-1">
                {colocatedMiners.filter((m) => m.status === 'online').length} / {colocatedMiners.length}
              </div>
            </div>
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-amber-400" /> Pending Actions
              </div>
              <div className="text-2xl font-mono font-bold text-amber-400 tabular-nums mt-1">
                {pendingPayments.length + pendingUserWithdrawals.length + pendingHashpower.length}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MINING FLEET */}
      {tab === 'fleet' && (
        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Add Colocated Miner Unit</h3>
                <p className="text-xs text-slate-400">
                  Provision physical rigs at Tier-3 data centers for customer hashpower leases.
                </p>
              </div>
              {colocatedMiners.length === 0 && (
                <button
                  onClick={() => runAction('seed', onSeedStarterFleet)}
                  disabled={busyId === 'seed'}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Seed Starter Fleet (6 Coins)
                </button>
              )}
            </div>

            <form onSubmit={handleAddMiner} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Coin</label>
                <select
                  value={minerCoin}
                  onChange={(e) => handleSelectMinerCoin(e.target.value as MiningCoin)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                >
                  {MINING_COINS.map((c) => (
                    <option key={c.coin} value={c.coin}>
                      {c.name} ({c.coin}) - {c.hashrateUnit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Rig Name</label>
                <input
                  type="text"
                  value={minerName}
                  onChange={(e) => setMinerName(e.target.value)}
                  placeholder="e.g. Antminer S21 Pro #04"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Data Center / Facility</label>
                <input
                  type="text"
                  value={facility}
                  onChange={(e) => setFacility(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Total Capacity</label>
                <input
                  type="number"
                  value={totalHashrate}
                  onChange={(e) => setTotalHashrate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Power Draw (W)</label>
                <input
                  type="number"
                  value={powerWatts}
                  onChange={(e) => setPowerWatts(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Daily Lease Rate ($/unit/day)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={ratePerDay}
                  onChange={(e) => setRatePerDay(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Stratum Host</label>
                <input
                  type="text"
                  value={stratumHost}
                  onChange={(e) => setStratumHost(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={addingMiner || !minerName.trim()}
                  className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Unit
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {colocatedMiners.map((m) => (
              <div key={m.id} className="surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{m.name}</div>
                    <div className="text-xs text-slate-400">{m.facility} · {m.coin}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                      m.status === 'online'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div>
                    <span className="text-slate-500">Allocated:</span>{' '}
                    {formatHashrate(m.allocatedHashrate, m.coin)} / {formatHashrate(m.totalHashrate, m.coin)}
                  </div>
                  <div>
                    <span className="text-slate-500">Rate:</span> ${m.priceUsdPerUnitDay}/day
                  </div>
                </div>

                <div className="flex gap-2 pt-2 border-t border-slate-800/80">
                  <button
                    onClick={() =>
                      runAction(m.id, () =>
                        onUpdateMinerStatus(m.id, m.status === 'online' ? 'maintenance' : 'online')
                      )
                    }
                    className="flex-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-300"
                  >
                    Toggle Status
                  </button>
                  <button
                    onClick={() => runAction(m.id, () => onDeleteMiner(m.id))}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: HASHPOWER ORDERS */}
      {tab === 'hashpower' && (
        <div className="space-y-3">
          {hashpowerOrders.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center text-xs text-slate-500">
              No hashpower contract orders submitted yet.
            </div>
          ) : (
            hashpowerOrders.map((o) => (
              <div key={o.id} className="surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">
                      {o.coin} Contract · {formatHashrate(o.hashrate, o.coin)} ({o.durationHours}h)
                    </div>
                    <div className="text-xs text-slate-400">
                      User: {o.email} · Mode: {o.mode} · Source: {o.source}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-base font-bold text-slate-100">${formatMoney(o.totalUsd)}</div>
                    <div className="text-xs capitalize text-emerald-400">{o.status}</div>
                  </div>
                </div>

                {o.status === 'submitted' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => runAction(o.id, () => onUpdateHashpowerOrder(o, 'active'))}
                      disabled={busyId === o.id}
                      className="flex-1 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold"
                    >
                      Activate Hashpower Lease
                    </button>
                    <button
                      onClick={() => runAction(o.id, () => onUpdateHashpowerOrder(o, 'canceled'))}
                      disabled={busyId === o.id}
                      className="flex-1 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold"
                    >
                      Cancel Order
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: USER PAYMENTS */}
      {tab === 'payments' && (
        <div className="space-y-3">
          {payments.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center text-xs text-slate-500">
              No subscription payments recorded yet.
            </div>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{p.email}</div>
                    <div className="text-xs text-slate-400">
                      Tier: <strong className="text-emerald-400 uppercase">{p.tier}</strong> ({p.billingCycle}) · Ref: {p.referenceCode}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-base font-bold text-slate-100">${formatMoney(p.amountUsd)}</div>
                    <div className="text-xs capitalize text-amber-400">{p.status}</div>
                  </div>
                </div>

                {p.txHash && (
                  <div className="text-xs font-mono text-slate-400 break-all bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                    Tx: {p.txHash}
                  </div>
                )}

                {p.status === 'submitted' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => runAction(p.id, () => onConfirmPayment(p))}
                      disabled={busyId === p.id}
                      className="flex-1 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer"
                    >
                      Confirm &amp; Activate Plan
                    </button>
                    <button
                      onClick={() => runAction(p.id, () => onCancelPayment(p.id))}
                      disabled={busyId === p.id}
                      className="flex-1 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
                    >
                      Cancel Payment
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 6: USER WITHDRAWALS */}
      {tab === 'withdrawals' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">User Withdrawal Requests</h3>
              <p className="text-xs text-slate-400">
                Payout requests submitted by regular traders from their 50% AdSense dividends.
              </p>
            </div>
            <span className="text-xs font-mono text-amber-400">
              {pendingUserWithdrawals.length} pending approval
            </span>
          </div>

          {userWithdrawals.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center text-xs text-slate-500">
              No user withdrawal requests yet.
            </div>
          ) : (
            userWithdrawals.map((w) => (
              <div key={w.id} className="surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{w.email}</div>
                    <div className="text-xs font-mono text-slate-400 break-all">
                      {w.payoutMethod === 'bank' ? 'DIRECT DEPOSIT (BANK)' : w.payoutMethod.toUpperCase()} · {w.destination}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-base font-bold text-slate-100">${formatMoney(w.amount)}</div>
                    <div className="text-xs capitalize text-amber-400">{w.status}</div>
                  </div>
                </div>

                {w.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => runAction(w.id, () => onUpdateWithdrawal(w.id, 'completed'))}
                      disabled={busyId === w.id}
                      className="flex-1 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer"
                    >
                      Mark Completed
                    </button>
                    <button
                      onClick={() => runAction(w.id, () => onUpdateWithdrawal(w.id, 'rejected'))}
                      disabled={busyId === w.id}
                      className="flex-1 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 7: USERS */}
      {tab === 'users' && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-left">
                  <th className="py-3 px-4 font-medium">User</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Referral Code</th>
                  <th className="py-3 px-4 font-medium text-right">Desk Balance</th>
                  <th className="py-3 px-4 font-medium text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 px-4 text-slate-200 font-medium">{u.email}</td>
                    <td className="py-3 px-4 capitalize text-emerald-400">
                      {u.subscriptionStatus} ({u.subscriptionTier})
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">{u.referralCode}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-200 tabular-nums">
                      ${formatMoney(u.paperCashBalance)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-500">
                      {u.createdAt ? timeAgo(u.createdAt.toMillis()) : 'recent'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATOR WITHDRAWAL MODAL */}
      {withdrawModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setWithdrawModalOpen(false)}
        >
          <div
            className="w-full max-w-lg surface-elevated rounded-2xl p-6 space-y-4 border border-emerald-500/30"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-semibold text-slate-100">
                  Withdraw App Platform Earnings
                </h3>
              </div>
              <button onClick={() => setWithdrawModalOpen(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Disburse your accrued app earnings directly to your personal crypto wallet, PayPal, or Bank ACH account.
            </p>

            {withdrawNotice && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                {withdrawNotice}
              </div>
            )}
            {withdrawError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                {withdrawError}
              </div>
            )}

            <form onSubmit={handleCreatorWithdrawSubmit} className="space-y-4 text-xs">
              {/* Available Balance Banner */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Withdrawable App Earnings:</span>
                <span className="font-mono text-emerald-400 font-bold text-sm">
                  ${formatMoney(availableCreatorBalance)} USD
                </span>
              </div>

              {/* Amount Input with Quick Percent Buttons */}
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium block">Withdrawal Amount ($ USD)</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-slate-500 font-mono">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max={availableCreatorBalance}
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="e.g. 50.00"
                    className="w-full pl-8 pr-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex gap-1.5 pt-1">
                  {[0.25, 0.5, 0.75, 1.0].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setWithdrawAmount(
                          (availableCreatorBalance * pct).toFixed(2)
                        )
                      }
                      className="flex-1 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-[11px] font-mono cursor-pointer"
                    >
                      {pct === 1.0 ? 'MAX' : `${pct * 100}%`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payout Method */}
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium block">Payout Method</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { key: 'usdt', label: 'USDT' },
                      { key: 'usdc', label: 'USDC' },
                      { key: 'paypal', label: 'PayPal' },
                      { key: 'bank', label: 'Bank ACH' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => handleSelectWithdrawMethod(m.key)}
                      className={`py-2 px-2 rounded-xl text-center font-semibold text-xs border cursor-pointer transition-colors ${
                        withdrawMethod === m.key
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Destination Address */}
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium block">
                  {withdrawMethod === 'paypal'
                    ? 'PayPal Email'
                    : withdrawMethod === 'bank'
                    ? 'Bank ACH Details (Bank Name | Routing: ... | Acct: ...)'
                    : 'Crypto Wallet Address'}
                </label>
                <input
                  type="text"
                  value={withdrawDestination}
                  onChange={(e) => setWithdrawDestination(e.target.value)}
                  placeholder={
                    withdrawMethod === 'paypal'
                      ? 'your-paypal@example.com'
                      : withdrawMethod === 'bank'
                      ? 'Chase Bank | Routing: 123456789 | Acct: 987654321'
                      : '0x... or T...'
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl font-mono text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Instant Auto-Settlement Checkbox */}
              <label className="flex items-center gap-2 text-slate-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autoCompleteWithdrawal}
                  onChange={(e) => setAutoCompleteWithdrawal(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Instant creator disbursement ledger entry</span>
              </label>

              <button
                type="submit"
                disabled={submittingWithdrawal || availableCreatorBalance < 1}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10 disabled:opacity-50"
              >
                {submittingWithdrawal ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Banknote className="w-4 h-4" />
                )}
                Confirm Payout (${withdrawAmount || '0.00'})
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CREATOR PAYOUT DESTINATIONS MODAL */}
      {editPayoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditPayoutOpen(false)}
        >
          <div
            className="w-full max-w-md surface-elevated rounded-2xl p-6 space-y-4 border border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">
                Update Creator Payout Destinations
              </h3>
              <button onClick={() => setEditPayoutOpen(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Save your preferred wallet and account addresses so your future app earnings payouts route automatically.
            </p>

            {payoutPrefMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
                {payoutPrefMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Preferred Method</label>
                <select
                  value={prefMethod}
                  onChange={(e) => setPrefMethod(e.target.value as PayoutMethod)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value="usdt">USDT Wallet (BEP-20 / TRC-20)</option>
                  <option value="usdc">USDC Wallet (ERC-20 / Base / Solana)</option>
                  <option value="paypal">PayPal</option>
                  <option value="bank">Direct Deposit (Bank ACH)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Crypto Wallet Address (USDT / USDC)</label>
                <input
                  type="text"
                  value={prefCrypto}
                  onChange={(e) => setPrefCrypto(e.target.value)}
                  placeholder="0x... or T..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">PayPal Email</label>
                <input
                  type="email"
                  value={prefPaypal}
                  onChange={(e) => setPrefPaypal(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Bank ACH Details</label>
                <input
                  type="text"
                  value={prefBank}
                  onChange={(e) => setPrefBank(e.target.value)}
                  placeholder="Bank Name | Routing: ... | Acct: ..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-slate-100"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveCreatorPayoutPref}
                disabled={savingPayoutPref}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingPayoutPref ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Payout Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
