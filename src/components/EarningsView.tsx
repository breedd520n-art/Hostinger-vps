import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  Coins,
  Copy,
  Crown,
  DollarSign,
  Loader2,
  Mail,
  Save,
  Share2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdCredit,
  PayoutMethod,
  ReferralRecord,
  UserProfile,
  WithdrawalRequest,
} from '../types/trading';
import { formatMoney, timeAgo } from '../data/catalog';
import { AdSenseBanner } from './AdSenseBanner';

type ActivePayoutMethod = 'usdt' | 'usdc' | 'paypal' | 'bank';

interface EarningsViewProps {
  profile: UserProfile;
  adCredits: AdCredit[];
  withdrawals: WithdrawalRequest[];
  referrals: ReferralRecord[];
  onClaimAdImpression: () => Promise<void>;
  onSavePayout: (params: {
    preferredPayoutMethod: PayoutMethod;
    paypalEmail: string;
    cryptoWalletAddress: string;
    bankDetails: string;
  }) => Promise<void>;
  onSubmitWithdrawal: (params: {
    amount: number;
    payoutMethod: PayoutMethod;
    destination: string;
  }) => Promise<void>;
  isAdmin?: boolean;
  onOpenCreatorStudio?: () => void;
  onBack: () => void;
}

function normalizeMethod(method: PayoutMethod): ActivePayoutMethod {
  if (method === 'usdt' || method === 'usdc' || method === 'paypal' || method === 'bank') {
    return method;
  }
  return 'usdt';
}

function formatPayoutLabel(method: PayoutMethod): string {
  switch (method) {
    case 'usdt':
      return 'USDT';
    case 'usdc':
      return 'USDC';
    case 'paypal':
      return 'PayPal';
    case 'bank':
      return 'Direct Deposit (Bank)';
    default:
      return 'Crypto';
  }
}

function parseBankDetails(raw?: string): { bankName: string; routingNumber: string; accountNumber: string } {
  if (!raw) return { bankName: '', routingNumber: '', accountNumber: '' };
  const parts = raw.split('|').map((s) => s.trim());
  const bankName = parts[0] || '';
  const routingPart = parts.find((p) => p.toLowerCase().startsWith('routing:')) || '';
  const acctPart = parts.find((p) => p.toLowerCase().startsWith('acct:')) || '';
  return {
    bankName,
    routingNumber: routingPart.replace(/^routing:\s*/i, '').trim(),
    accountNumber: acctPart.replace(/^acct:\s*/i, '').trim(),
  };
}

function parseCryptoField(raw?: string): { address: string; network: string } {
  const cleaned = (raw || '').trim();
  const match = cleaned.match(/^(.*?)\s*\(([^)]+)\)$/);
  if (match) {
    return { address: match[1].trim(), network: match[2].trim() };
  }
  return { address: cleaned, network: '' };
}

export function EarningsView({
  profile,
  adCredits,
  withdrawals,
  referrals,
  onClaimAdImpression,
  onSavePayout,
  onSubmitWithdrawal,
  isAdmin,
  onOpenCreatorStudio,
  onBack,
}: EarningsViewProps) {
  const initialCrypto = parseCryptoField(profile.cryptoWalletAddress);
  const initialBank = parseBankDetails(profile.bankDetails);

  const [selectedMethod, setSelectedMethod] = useState<ActivePayoutMethod>(
    normalizeMethod(profile.preferredPayoutMethod)
  );
  const [usdtAddress, setUsdtAddress] = useState(
    profile.preferredPayoutMethod === 'usdc' ? '' : initialCrypto.address
  );
  const [usdtNetwork, setUsdtNetwork] = useState(
    profile.preferredPayoutMethod !== 'usdc' && initialCrypto.network
      ? initialCrypto.network
      : 'BEP-20'
  );
  const [usdcAddress, setUsdcAddress] = useState(
    profile.preferredPayoutMethod === 'usdc' ? initialCrypto.address : initialCrypto.address
  );
  const [usdcNetwork, setUsdcNetwork] = useState(
    profile.preferredPayoutMethod === 'usdc' && initialCrypto.network
      ? initialCrypto.network
      : 'ERC-20'
  );
  const [paypalEmail, setPaypalEmail] = useState(profile.paypalEmail || profile.email);
  const [bankName, setBankName] = useState(initialBank.bankName);
  const [routingNumber, setRoutingNumber] = useState(initialBank.routingNumber);
  const [accountNumber, setAccountNumber] = useState(initialBank.accountNumber);

  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutNotice, setPayoutNotice] = useState<string | null>(null);
  const [payoutError, setPayoutError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const parsedCrypto = parseCryptoField(profile.cryptoWalletAddress);
    const parsedBank = parseBankDetails(profile.bankDetails);
    setSelectedMethod(normalizeMethod(profile.preferredPayoutMethod));
    if (parsedCrypto.address) {
      if (profile.preferredPayoutMethod === 'usdc') {
        setUsdcAddress(parsedCrypto.address);
        if (parsedCrypto.network) setUsdcNetwork(parsedCrypto.network);
      } else {
        setUsdtAddress(parsedCrypto.address);
        if (parsedCrypto.network) setUsdtNetwork(parsedCrypto.network);
      }
    }
    setPaypalEmail(profile.paypalEmail || profile.email);
    setBankName(parsedBank.bankName);
    setRoutingNumber(parsedBank.routingNumber);
    setAccountNumber(parsedBank.accountNumber);
  }, [
    profile.preferredPayoutMethod,
    profile.cryptoWalletAddress,
    profile.paypalEmail,
    profile.email,
    profile.bankDetails,
  ]);

  const available = profile.adRevenueBalanceUsd;
  const userSharePct = 50;
  const appSharePct = 50;
  const totalGrossCents = adCredits.reduce((sum, c) => sum + Number(c.revenueCents || 0), 0);
  const totalAppShareUsd =
    (totalGrossCents - adCredits.reduce((s, c) => s + Number(c.userShareCents || 0), 0)) / 100;
  const convertedRefs = referrals.filter((r) => r.status === 'converted').length;
  const totalCommissions = referrals.reduce((sum, r) => sum + Number(r.commissionUsd || 0), 0);

  function buildDestinationFor(method: ActivePayoutMethod): {
    ok: boolean;
    destination: string;
    cryptoValue: string;
    bankValue: string;
    error?: string;
  } {
    const formattedBank =
      bankName.trim() || routingNumber.trim() || accountNumber.trim()
        ? `${bankName.trim()} | Routing: ${routingNumber.trim()} | Acct: ${accountNumber.trim()}`.slice(
            0,
            254
          )
        : (profile.bankDetails || '').trim();

    if (method === 'usdt') {
      const addr = usdtAddress.trim();
      if (addr.length < 10) {
        return {
          ok: false,
          destination: '',
          cryptoValue: profile.cryptoWalletAddress || '',
          bankValue: formattedBank,
          error: 'Enter a valid USDT wallet address (at least 10 characters).',
        };
      }
      const cryptoValue = `${addr} (${usdtNetwork})`.slice(0, 128);
      return { ok: true, destination: cryptoValue, cryptoValue, bankValue: formattedBank };
    }

    if (method === 'usdc') {
      const addr = usdcAddress.trim();
      if (addr.length < 10) {
        return {
          ok: false,
          destination: '',
          cryptoValue: profile.cryptoWalletAddress || '',
          bankValue: formattedBank,
          error: 'Enter a valid USDC wallet address (at least 10 characters).',
        };
      }
      const cryptoValue = `${addr} (${usdcNetwork})`.slice(0, 128);
      return { ok: true, destination: cryptoValue, cryptoValue, bankValue: formattedBank };
    }

    if (method === 'paypal') {
      const email = paypalEmail.trim();
      if (!email.includes('@') || email.length < 5) {
        return {
          ok: false,
          destination: '',
          cryptoValue: profile.cryptoWalletAddress || '',
          bankValue: formattedBank,
          error: 'Enter a valid PayPal email address.',
        };
      }
      return {
        ok: true,
        destination: email.slice(0, 254),
        cryptoValue: profile.cryptoWalletAddress || '',
        bankValue: formattedBank,
      };
    }

    const bank = bankName.trim();
    const routing = routingNumber.replace(/\s+/g, '');
    const acct = accountNumber.replace(/\s+/g, '');
    if (!bank || routing.length < 6 || acct.length < 4) {
      return {
        ok: false,
        destination: '',
        cryptoValue: profile.cryptoWalletAddress || '',
        bankValue: formattedBank,
        error: 'Enter Bank Name, Routing Number, and Account Number for Direct Deposit.',
      };
    }
    const bankValue = `${bank} | Routing: ${routing} | Acct: ${acct}`.slice(0, 254);
    return {
      ok: true,
      destination: bankValue,
      cryptoValue: profile.cryptoWalletAddress || '',
      bankValue,
    };
  }

  async function handleSavePayoutMethod() {
    setPayoutNotice(null);
    setPayoutError(null);
    const built = buildDestinationFor(selectedMethod);
    if (!built.ok) {
      setPayoutError(built.error || 'Complete the payout fields first.');
      return;
    }
    setSavingPayout(true);
    try {
      await onSavePayout({
        preferredPayoutMethod: selectedMethod,
        paypalEmail: paypalEmail.trim() || profile.email,
        cryptoWalletAddress: built.cryptoValue,
        bankDetails: built.bankValue,
      });
      setPayoutNotice(`${formatPayoutLabel(selectedMethod)} payout method saved.`);
    } catch (err) {
      setPayoutError(err instanceof Error ? err.message : 'Unable to save payout method.');
    } finally {
      setSavingPayout(false);
    }
  }

  async function handleWithdraw() {
    setModalError(null);
    const val = parseFloat(amount);
    if (!val || val < 1 || val > available) {
      setModalError('Enter an amount between $1.00 and your available balance.');
      return;
    }
    const built = buildDestinationFor(selectedMethod);
    if (!built.ok) {
      setModalError(built.error || 'Enter a valid payout destination.');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await onSavePayout({
        preferredPayoutMethod: selectedMethod,
        paypalEmail: paypalEmail.trim() || profile.email,
        cryptoWalletAddress: built.cryptoValue,
        bankDetails: built.bankValue,
      });
      await onSubmitWithdrawal({
        amount: val,
        payoutMethod: selectedMethod,
        destination: built.destination,
      });
      setAmount('');
      setModalOpen(false);
      setNotice(
        `Withdrawal of $${formatMoney(val)} via ${formatPayoutLabel(selectedMethod)} submitted.`
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to submit withdrawal.');
    } finally {
      setBusy(false);
    }
  }

  function handleCopyRef() {
    const url = `${window.location.origin}/?ref=${encodeURIComponent(profile.referralCode)}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const activePreview = buildDestinationFor(selectedMethod);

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
            Earnings &amp; AdSense Rewards
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            50/50 Google AdSense revenue share between users and Smart Trackerv8, plus referral commissions.
          </p>
        </div>

        <button
          onClick={() => {
            setModalError(null);
            setModalOpen(true);
          }}
          disabled={available < 1}
          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
        >
          Withdraw (${formatMoney(available)})
        </button>
      </div>

      {/* Creator Vault Notice (Only visible to creator) */}
      {isAdmin && (
        <div className="surface-card rounded-2xl p-4 border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-slate-900 to-emerald-500/10 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <span>Private Creator Vault</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 bg-amber-500/20 rounded border border-amber-500/40 text-amber-200">
                  Only accessible to you
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Manage all incoming subscription payments ($9.99, $19.99, $99, $199), 50% AdSense dividends, and disburse app earnings.
              </p>
            </div>
          </div>
          {onOpenCreatorStudio && (
            <button
              onClick={onOpenCreatorStudio}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-all shadow-md shadow-amber-500/10"
            >
              Open Creator Studio &amp; Withdrawals
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Your Balance (50%)</div>
          <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
            ${formatMoney(available, 4)}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">AdSense Views</div>
          <div className="text-xl font-mono font-bold text-slate-100 tabular-nums mt-1">
            {profile.adImpressionsCount.toLocaleString()}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">App Split Share (50%)</div>
          <div className="text-xl font-mono font-bold text-slate-200 tabular-nums mt-1">
            ${formatMoney(totalAppShareUsd, 4)}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Referrals / Comm.</div>
          <div className="text-xl font-mono font-bold text-amber-400 tabular-nums mt-1">
            {referrals.length} ({convertedRefs}) · ${formatMoney(totalCommissions)}
          </div>
        </div>
      </div>

      {/* 50/50 Revenue Split Visualization */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">50 / 50 AdSense Revenue Split</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              AdSense placement revenue splits 50% to the user balance and 50% to Smart Trackerv8.
            </p>
          </div>
        </div>

        <div className="flex h-7 rounded-xl overflow-hidden border border-slate-800 font-mono text-xs font-bold">
          <div
            style={{ width: `${userSharePct}%` }}
            className="bg-emerald-500 text-slate-950 flex items-center justify-center"
          >
            User {userSharePct}%
          </div>
          <div
            style={{ width: `${appSharePct}%` }}
            className="bg-slate-800 text-slate-200 flex items-center justify-center"
          >
            App {appSharePct}%
          </div>
        </div>
      </div>

      {/* Live Google AdSense Placement */}
      <AdSenseBanner onAdDisplayed={onClaimAdImpression} />

      {/* Withdrawal & Payout Methods (USDT, USDC, PayPal, Direct Deposit Bank) */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              Withdrawal &amp; Payout Methods
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose how you want to withdraw earnings: USDT, USDC, PayPal, or Direct Deposit (Bank ACH).
            </p>
          </div>
          <span className="text-xs text-slate-400">
            Default:{' '}
            <strong className="text-emerald-400">
              {formatPayoutLabel(profile.preferredPayoutMethod)}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(
            [
              {
                key: 'usdt',
                label: 'USDT',
                sub: 'BEP-20 / TRC-20 / ERC-20',
                icon: Coins,
              },
              {
                key: 'usdc',
                label: 'USDC',
                sub: 'ERC-20 / Base / Solana',
                icon: Coins,
              },
              {
                key: 'paypal',
                label: 'PayPal',
                sub: 'Instant email payout',
                icon: Mail,
              },
              {
                key: 'bank',
                label: 'Direct Deposit',
                sub: 'Bank ACH transfer',
                icon: Building2,
              },
            ] as const
          ).map((method) => {
            const Icon = method.icon;
            const active = selectedMethod === method.key;
            return (
              <button
                key={method.key}
                type="button"
                onClick={() => {
                  setSelectedMethod(method.key);
                  setPayoutError(null);
                  setPayoutNotice(null);
                }}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-emerald-300' : 'text-slate-100'
                    }`}
                  >
                    {method.label}
                  </span>
                  <Icon
                    className={`w-3.5 h-3.5 ${active ? 'text-emerald-400' : 'text-slate-500'}`}
                  />
                </div>
                <div className="text-[11px] text-slate-500 truncate">{method.sub}</div>
              </button>
            );
          })}
        </div>

        {/* Selected Method Form */}
        {selectedMethod === 'usdt' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1.5">USDT Wallet Address</label>
              <input
                type="text"
                value={usdtAddress}
                onChange={(e) => setUsdtAddress(e.target.value)}
                placeholder="0x... or T..."
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Network</label>
              <select
                value={usdtNetwork}
                onChange={(e) => setUsdtNetwork(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="BEP-20">BEP-20 (BSC)</option>
                <option value="TRC-20">TRC-20 (TRON)</option>
                <option value="ERC-20">ERC-20 (Ethereum)</option>
                <option value="SOL">Solana (SPL)</option>
              </select>
            </div>
          </div>
        )}

        {selectedMethod === 'usdc' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1.5">USDC Wallet Address</label>
              <input
                type="text"
                value={usdcAddress}
                onChange={(e) => setUsdcAddress(e.target.value)}
                placeholder="0x... or Solana address"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Network</label>
              <select
                value={usdcNetwork}
                onChange={(e) => setUsdcNetwork(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="ERC-20">ERC-20 (Ethereum)</option>
                <option value="Base">Base</option>
                <option value="BEP-20">BEP-20 (BSC)</option>
                <option value="Solana">Solana (SPL)</option>
              </select>
            </div>
          </div>
        )}

        {selectedMethod === 'paypal' && (
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">PayPal Email Address</label>
            <input
              type="email"
              value={paypalEmail}
              onChange={(e) => setPaypalEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
        )}

        {selectedMethod === 'bank' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Bank Name</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. Chase / Bank of America"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Routing Number</label>
              <input
                type="text"
                value={routingNumber}
                onChange={(e) => setRoutingNumber(e.target.value)}
                placeholder="9-digit ABA routing"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Account Number</label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Checking / Savings account #"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleSavePayoutMethod}
            disabled={savingPayout}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {savingPayout ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save {formatPayoutLabel(selectedMethod)}
          </button>

          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setModalOpen(true);
            }}
            disabled={available < 1}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors disabled:opacity-40 cursor-pointer"
          >
            Withdraw via {formatPayoutLabel(selectedMethod)}
          </button>
        </div>

        {payoutNotice && (
          <div className="text-xs px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            {payoutNotice}
          </div>
        )}
        {payoutError && (
          <div className="text-xs px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
            {payoutError}
          </div>
        )}
      </div>

      {/* Referral Box */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-4 h-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Affiliate Referral Link</h3>
              <p className="text-xs text-slate-400">20% recurring commission + 1 free month on upgrade</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <code className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-300">
              {profile.referralCode}
            </code>
            <button
              onClick={handleCopyRef}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Invite'}
            </button>
          </div>
        </div>
      </div>

      {/* Recent Credits & Withdrawals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            Recent Ad Credits
          </h3>
          {adCredits.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No ad credits logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-800/60 max-h-64 overflow-y-auto">
              {adCredits.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="text-slate-200 font-medium">{c.adUnit}</div>
                    <div className="text-slate-500">
                      {c.createdAt ? timeAgo(c.createdAt.toMillis()) : 'just now'}
                    </div>
                  </div>
                  <div className="font-mono font-semibold text-emerald-400 tabular-nums">
                    +${formatMoney(c.userShareCents / 100, 4)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-amber-400" />
            Withdrawal History
          </h3>
          {withdrawals.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No withdrawal requests submitted.</p>
          ) : (
            <div className="divide-y divide-slate-800/60 max-h-64 overflow-y-auto">
              {withdrawals.map((w) => (
                <div key={w.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-mono font-semibold text-slate-100 tabular-nums">
                      ${formatMoney(w.amount)} · {formatPayoutLabel(w.payoutMethod)}
                    </div>
                    <div className="text-slate-500 truncate max-w-[240px]">{w.destination}</div>
                  </div>
                  <span
                    className={`capitalize font-medium ${
                      w.status === 'completed'
                        ? 'text-emerald-400'
                        : w.status === 'pending'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {w.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {notice && (
        <div className="text-xs px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
          {notice}
        </div>
      )}

      {/* Withdrawal Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg surface-elevated rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Request Withdrawal</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-400 flex items-center justify-between">
              <span>
                Available: <strong className="text-emerald-400 font-mono">${formatMoney(available)}</strong>
              </span>
              <button
                type="button"
                onClick={() => setAmount(available.toFixed(2))}
                className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
              >
                Use Max
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Withdrawal Method</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { key: 'usdt', label: 'USDT' },
                    { key: 'usdc', label: 'USDC' },
                    { key: 'paypal', label: 'PayPal' },
                    { key: 'bank', label: 'Direct Deposit' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      setSelectedMethod(m.key);
                      setModalError(null);
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      selectedMethod === m.key
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedMethod === 'usdt' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">USDT Wallet</label>
                  <input
                    type="text"
                    value={usdtAddress}
                    onChange={(e) => setUsdtAddress(e.target.value)}
                    placeholder="0x... or T..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Network</label>
                  <select
                    value={usdtNetwork}
                    onChange={(e) => setUsdtNetwork(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="BEP-20">BEP-20</option>
                    <option value="TRC-20">TRC-20</option>
                    <option value="ERC-20">ERC-20</option>
                    <option value="SOL">Solana</option>
                  </select>
                </div>
              </div>
            )}

            {selectedMethod === 'usdc' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">USDC Wallet</label>
                  <input
                    type="text"
                    value={usdcAddress}
                    onChange={(e) => setUsdcAddress(e.target.value)}
                    placeholder="0x... or Solana address"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Network</label>
                  <select
                    value={usdcNetwork}
                    onChange={(e) => setUsdcNetwork(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="ERC-20">ERC-20</option>
                    <option value="Base">Base</option>
                    <option value="BEP-20">BEP-20</option>
                    <option value="Solana">Solana</option>
                  </select>
                </div>
              </div>
            )}

            {selectedMethod === 'paypal' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">PayPal Email</label>
                <input
                  type="email"
                  value={paypalEmail}
                  onChange={(e) => setPaypalEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {selectedMethod === 'bank' && (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. Chase / Bank of America"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Routing Number</label>
                    <input
                      type="text"
                      value={routingNumber}
                      onChange={(e) => setRoutingNumber(e.target.value)}
                      placeholder="9-digit ABA"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Account Number</label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="Account #"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {activePreview.ok && (
              <div className="text-[11px] text-slate-400 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 font-mono break-all">
                Payout to: {activePreview.destination}
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Amount (USD, min $1.00)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                max={available}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1.00"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {modalError && (
              <div className="text-xs px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
                {modalError}
              </div>
            )}

            <button
              onClick={handleWithdraw}
              disabled={busy}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Withdrawal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
