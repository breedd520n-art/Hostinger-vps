import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  ExternalLink,
  Github,
  Landmark,
  Link2,
  Loader2,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  BillingCycle,
  PartnerLink,
  PaymentMethod,
  PayoutMethod,
  SubscriptionPayment,
  SubscriptionTier,
  UserProfile,
} from '../types/trading';
import { BROKER_PARTNERS, formatMoney, timeAgo } from '../data/catalog';

interface GitHubStatus {
  configured: boolean;
  configIssue?: string | null;
  connected: boolean;
  account: { login: string; name: string | null; email: string | null; avatarUrl: string } | null;
  callbackUrl: string;
}

interface PartnersViewProps {
  profile: UserProfile;
  partnerLinks: PartnerLink[];
  payments: SubscriptionPayment[];
  onSavePayout: (params: {
    preferredPayoutMethod: PayoutMethod;
    paypalEmail: string;
    cryptoWalletAddress: string;
    bankDetails: string;
  }) => Promise<void>;
  onLinkPartner: (partnerId: string, partnerName: string, accountId: string) => Promise<void>;
  onSubmitPayment: (params: {
    tier: SubscriptionTier;
    billingCycle: BillingCycle;
    paymentMethod: PaymentMethod;
    amountUsd: number;
    txHash: string;
  }) => Promise<void>;
  onBack: () => void;
}

export function PartnersView({
  profile,
  partnerLinks,
  payments,
  onSavePayout,
  onLinkPartner,
  onSubmitPayment,
  onBack,
}: PartnersViewProps) {
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>(
    profile.preferredPayoutMethod === 'crypto' ? 'usdt' : profile.preferredPayoutMethod
  );
  const [paypalEmail, setPaypalEmail] = useState(profile.paypalEmail || profile.email);
  const [cryptoAddress, setCryptoAddress] = useState(profile.cryptoWalletAddress || '');
  const [bankDetails, setBankDetails] = useState(profile.bankDetails || '');
  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutMsg, setPayoutMsg] = useState<string | null>(null);

  const [linkPartnerModal, setLinkPartnerModal] = useState<{
    partnerId: string;
    partnerName: string;
  } | null>(null);
  const [brokerAccountId, setBrokerAccountId] = useState('');
  const [linking, setLinking] = useState(false);

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [tier, setTier] = useState<SubscriptionTier>('basic');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('usdt_bep20');
  const [txHash, setTxHash] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payMsg, setPayMsg] = useState<string | null>(null);

  const [ghStatus, setGhStatus] = useState<GitHubStatus | null>(null);
  const [ghBusy, setGhBusy] = useState(false);

  async function loadGithubStatus() {
    try {
      const res = await fetch('/api/auth/github/status', { credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as GitHubStatus;
        setGhStatus(data);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadGithubStatus();
    const handler = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'GITHUB_OAUTH_SUCCESS') {
        setGhBusy(false);
        loadGithubStatus();
      } else if (event.data?.type === 'GITHUB_OAUTH_ERROR') {
        setGhBusy(false);
        setPayoutMsg(typeof event.data?.error === 'string' ? event.data.error : 'GitHub OAuth failed.');
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  async function handleConnectGitHub() {
    setGhBusy(true);
    try {
      const res = await fetch('/api/auth/github/url', { credentials: 'include' });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setPayoutMsg(errBody.error || 'GitHub OAuth is not configured properly.');
        setGhBusy(false);
        return;
      }
      const { url } = (await res.json()) as { url: string };
      const popup = window.open(url, 'github_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setPayoutMsg('Allow popups to complete GitHub OAuth sign-in.');
        setGhBusy(false);
        return;
      }
      const poll = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(poll);
          setGhBusy(false);
          loadGithubStatus();
        }
      }, 500);
    } catch {
      setGhBusy(false);
    }
  }

  async function handleDisconnectGitHub() {
    await fetch('/api/auth/github/logout', { method: 'POST', credentials: 'include' });
    loadGithubStatus();
  }

  const approvedLinks = partnerLinks.filter((p) => p.verificationStatus === 'approved');
  const cashbackRate =
    0.05 +
    approvedLinks.reduce((sum, link) => {
      const partner = BROKER_PARTNERS.find((b) => b.partnerId === link.partnerId);
      return sum + (partner?.bonusPayoutRate ?? 0);
    }, 0);

  const trialDaysLeft = Math.max(
    0,
    Math.ceil((new Date(profile.trialEndDate).getTime() - Date.now()) / 86_400_000)
  );

  const planAmount =
    tier === 'pro'
      ? billingCycle === 'annual'
        ? 199
        : 19.99
      : billingCycle === 'annual'
      ? 99
      : 9.99;

  async function handleSavePayout() {
    setSavingPayout(true);
    setPayoutMsg(null);
    try {
      await onSavePayout({
        preferredPayoutMethod: payoutMethod,
        paypalEmail: paypalEmail.trim(),
        cryptoWalletAddress: cryptoAddress.trim(),
        bankDetails: bankDetails.trim(),
      });
      setPayoutMsg('Payout preferences saved.');
    } catch (err) {
      setPayoutMsg(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSavingPayout(false);
    }
  }

  async function handleConfirmPartnerLink() {
    if (!linkPartnerModal || !brokerAccountId.trim()) return;
    setLinking(true);
    try {
      await onLinkPartner(
        linkPartnerModal.partnerId,
        linkPartnerModal.partnerName,
        brokerAccountId.trim()
      );
      setLinkPartnerModal(null);
      setBrokerAccountId('');
    } finally {
      setLinking(false);
    }
  }

  async function handleSubmitPayment() {
    if (!txHash.trim()) {
      setPayMsg('Enter your transaction hash or PayPal transaction ID.');
      return;
    }
    setSubmittingPay(true);
    setPayMsg(null);
    try {
      await onSubmitPayment({
        tier,
        billingCycle,
        paymentMethod,
        amountUsd: planAmount,
        txHash: txHash.trim(),
      });
      setTxHash('');
      setUpgradeOpen(false);
      setPayoutMsg('Payment reference submitted for verification.');
    } catch (err) {
      setPayMsg(err instanceof Error ? err.message : 'Payment submission failed.');
    } finally {
      setSubmittingPay(false);
    }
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

      <div>
        <h1 className="font-display text-2xl font-bold text-slate-100 tracking-tight">
          Partners &amp; Premium Hub
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage your subscription, regulated partner broker cash-back rate, payout routing, and GitHub integration.
        </p>
      </div>

      {/* Subscription Card */}
      <div className="surface-card rounded-2xl p-6 flex items-center justify-between gap-6 flex-wrap">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Crown className="w-4 h-4" />
            {profile.subscriptionStatus === 'trial'
              ? 'Free Trial'
              : profile.subscriptionTier === 'pro'
              ? 'Pro Premium'
              : 'Basic Premium'}
          </div>
          <div className="text-2xl font-mono font-bold text-slate-100">
            {profile.subscriptionStatus === 'active'
              ? profile.subscriptionTier === 'pro'
                ? profile.billingCycle === 'annual'
                  ? '$199/yr'
                  : '$19.99/mo'
                : profile.billingCycle === 'annual'
                ? '$99/yr'
                : '$9.99/mo'
              : '$9.99/mo after trial'}
          </div>
          <p className="text-xs text-slate-400">
            {profile.subscriptionStatus === 'trial'
              ? `${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} remaining in your 72-hour trial`
              : `Streak: ${profile.streakMonths} month${profile.streakMonths === 1 ? '' : 's'} · Cash-back rate ${(cashbackRate * 100).toFixed(1)}%`}
          </p>
        </div>

        <button
          onClick={() => setUpgradeOpen(true)}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {profile.subscriptionStatus === 'active' ? 'Manage / Upgrade Plan' : 'Upgrade to Premium'}
        </button>
      </div>

      {/* Partner Brokers */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Broker &amp; Decentralized Banking Partners</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Active cash-back rate:{' '}
              <strong className="text-emerald-400 font-mono">{(cashbackRate * 100).toFixed(1)}%</strong>
            </p>
          </div>
          <span className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Non-custodial · Trade directly with broker &amp; decentralized bank
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {BROKER_PARTNERS.map((partner) => {
            const linked = partnerLinks.find((l) => l.partnerId === partner.partnerId);
            const isBank = partner.partnerId === 'bancus-bank';
            return (
              <div
                key={partner.partnerId}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                  isBank
                    ? 'bg-gradient-to-b from-emerald-950/20 to-slate-950 border-emerald-500/30'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isBank && (
                        <div className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                          <Landmark className="w-3 h-3" />
                        </div>
                      )}
                      <span className="text-sm font-semibold text-slate-100 truncate">
                        {partner.partnerName}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-emerald-400 shrink-0">
                      +{(partner.bonusPayoutRate * 100).toFixed(1)}%
                    </span>
                  </div>
                  {isBank && (
                    <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Decentralized Bank
                    </span>
                  )}
                  <div className="text-xs text-slate-500">
                    {partner.regulator} · {partner.assetClasses}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{partner.description}</p>
                </div>

                {linked ? (
                  <div className="text-xs px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <span className="font-mono text-slate-300 truncate">ID: {linked.accountId}</span>
                    <span
                      className={`capitalize font-semibold ml-2 ${
                        linked.verificationStatus === 'approved'
                          ? 'text-emerald-400'
                          : linked.verificationStatus === 'pending'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {linked.verificationStatus}
                    </span>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        setLinkPartnerModal({
                          partnerId: partner.partnerId,
                          partnerName: partner.partnerName,
                        })
                      }
                      className="flex-1 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Link Account
                    </button>
                    <a
                      href={partner.referralUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open ${partner.partnerName} (${partner.referralUrl})`}
                      className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-emerald-300 text-xs flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Payout Routing */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Payout Routing Configuration</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Select your default destination for ad share and referral withdrawals.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label
            className={`p-4 rounded-xl border cursor-pointer space-y-2.5 ${
              payoutMethod === 'usdt'
                ? 'border-emerald-500/50 bg-emerald-500/5'
                : 'border-slate-800 bg-slate-950'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <input
                type="radio"
                checked={payoutMethod === 'usdt'}
                onChange={() => setPayoutMethod('usdt')}
                className="accent-emerald-500"
              />
              USDT Wallet (BEP-20 / TRC-20 / ERC-20)
            </div>
            <input
              type="text"
              value={cryptoAddress}
              onChange={(e) => setCryptoAddress(e.target.value)}
              placeholder="0x... or T..."
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label
            className={`p-4 rounded-xl border cursor-pointer space-y-2.5 ${
              payoutMethod === 'usdc'
                ? 'border-emerald-500/50 bg-emerald-500/5'
                : 'border-slate-800 bg-slate-950'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <input
                type="radio"
                checked={payoutMethod === 'usdc'}
                onChange={() => setPayoutMethod('usdc')}
                className="accent-emerald-500"
              />
              USDC Wallet (ERC-20 / Base / Solana)
            </div>
            <input
              type="text"
              value={cryptoAddress}
              onChange={(e) => setCryptoAddress(e.target.value)}
              placeholder="0x... or Solana address"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label
            className={`p-4 rounded-xl border cursor-pointer space-y-2.5 ${
              payoutMethod === 'paypal'
                ? 'border-emerald-500/50 bg-emerald-500/5'
                : 'border-slate-800 bg-slate-950'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <input
                type="radio"
                checked={payoutMethod === 'paypal'}
                onChange={() => setPayoutMethod('paypal')}
                className="accent-emerald-500"
              />
              PayPal Gateway
            </div>
            <input
              type="email"
              value={paypalEmail}
              onChange={(e) => setPaypalEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label
            className={`p-4 rounded-xl border cursor-pointer space-y-2.5 ${
              payoutMethod === 'bank'
                ? 'border-emerald-500/50 bg-emerald-500/5'
                : 'border-slate-800 bg-slate-950'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <input
                type="radio"
                checked={payoutMethod === 'bank'}
                onChange={() => setPayoutMethod('bank')}
                className="accent-emerald-500"
              />
              Direct Deposit (Bank ACH)
            </div>
            <input
              type="text"
              value={bankDetails}
              onChange={(e) => setBankDetails(e.target.value)}
              placeholder="Bank Name | Routing: ... | Acct: ..."
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </label>
        </div>

        <button
          onClick={handleSavePayout}
          disabled={savingPayout}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {savingPayout ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Save Payout Preferences
        </button>

        {payoutMsg && (
          <div className="text-xs px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            {payoutMsg}
          </div>
        )}
      </div>

      {/* GitHub Integration Card */}
      <div className="surface-card rounded-2xl p-6 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center">
              <Github className="w-4 h-4 text-slate-200" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">GitHub Account Connection</h3>
              <p className="text-xs text-slate-400">
                {ghStatus?.connected && ghStatus.account
                  ? `Connected as @${ghStatus.account.login}${ghStatus.account.email ? ` (${ghStatus.account.email})` : ''}`
                  : 'Connect your GitHub account via OAuth for repository workflows.'}
              </p>
            </div>
          </div>

          {ghStatus?.connected ? (
            <button
              onClick={handleDisconnectGitHub}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Disconnect
            </button>
          ) : (
            <button
              onClick={handleConnectGitHub}
              disabled={!ghStatus?.configured || ghBusy}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs flex items-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              {ghBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Github className="w-3.5 h-3.5" />}
              Connect GitHub
            </button>
          )}
        </div>

        {ghStatus && !ghStatus.configured && (
          <p className="text-xs text-slate-500">
            {ghStatus.configIssue ? (
              <span className="text-amber-300">{ghStatus.configIssue} </span>
            ) : null}
            Create an OAuth App at{' '}
            <a
              href="https://github.com/settings/developers"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 underline"
            >
              github.com/settings/developers
            </a>{' '}
            with callback URL <code className="font-mono text-slate-300">{ghStatus.callbackUrl}</code>, then add{' '}
            <code className="font-mono text-slate-300">GITHUB_CLIENT_ID</code> and{' '}
            <code className="font-mono text-slate-300">GITHUB_CLIENT_SECRET</code> in AI Studio Secrets.
          </p>
        )}
      </div>

      {/* Payment History */}
      {payments.length > 0 && (
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">Subscription Payment History</h3>
          <div className="divide-y divide-slate-800/60 text-xs">
            {payments.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-slate-200">
                    {p.referenceCode} · ${formatMoney(p.amountUsd)} ({p.tier.toUpperCase()} / {p.billingCycle})
                  </div>
                  <div className="text-slate-500">
                    {p.createdAt ? timeAgo(p.createdAt.toMillis()) : 'just now'}
                  </div>
                </div>
                <span
                  className={`capitalize font-semibold ${
                    p.status === 'confirmed'
                      ? 'text-emerald-400'
                      : p.status === 'canceled'
                      ? 'text-rose-400'
                      : 'text-amber-400'
                  }`}
                >
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Partner Link Modal */}
      {linkPartnerModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLinkPartnerModal(null)}
        >
          <div
            className="w-full max-w-md surface-elevated rounded-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">
                Link {linkPartnerModal.partnerName}
              </h3>
              <button onClick={() => setLinkPartnerModal(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Enter your account ID, client number, or wallet address on {linkPartnerModal.partnerName} to queue verification.
            </p>
            <input
              type="text"
              value={brokerAccountId}
              onChange={(e) => setBrokerAccountId(e.target.value)}
              placeholder="Account ID / Wallet Address"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              onClick={handleConfirmPartnerLink}
              disabled={linking || !brokerAccountId.trim()}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {linking && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit for Verification
            </button>
          </div>
        </div>
      )}

      {/* Upgrade Subscription Modal */}
      {upgradeOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setUpgradeOpen(false)}
        >
          <div
            className="w-full max-w-lg surface-elevated rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Upgrade Subscription</h3>
              <button onClick={() => setUpgradeOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit">
              {(['monthly', 'annual'] as const).map((cycle) => (
                <button
                  key={cycle}
                  onClick={() => setBillingCycle(cycle)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    billingCycle === cycle
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  {cycle} {cycle === 'annual' ? '(Save 17%)' : ''}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    key: 'basic' as const,
                    name: 'Basic Tier',
                    price: billingCycle === 'annual' ? '$99/yr' : '$9.99/mo',
                    desc: 'Live feeds, signals, trading terminal, 5% cash-back.',
                  },
                  {
                    key: 'pro' as const,
                    name: 'Pro Tier',
                    price: billingCycle === 'annual' ? '$199/yr' : '$19.99/mo',
                    desc: 'Priority signal alerts, Pro broker boost & mining multipliers.',
                  },
                ] as const
              ).map((plan) => (
                <button
                  key={plan.key}
                  onClick={() => setTier(plan.key)}
                  className={`p-4 rounded-xl border text-left space-y-1 cursor-pointer ${
                    tier === plan.key
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-100">{plan.name}</span>
                    {tier === plan.key && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <div className="text-lg font-mono font-bold text-emerald-400">{plan.price}</div>
                  <p className="text-xs text-slate-400">{plan.desc}</p>
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Payment Method</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'usdt_bep20', label: 'USDT BEP-20' },
                    { key: 'usdc', label: 'USDC' },
                    { key: 'paypal', label: 'PayPal' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    onClick={() => setPaymentMethod(m.key)}
                    className={`py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                      paymentMethod === m.key
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                {paymentMethod === 'paypal' ? 'PayPal Transaction ID' : 'On-Chain Transaction Hash'}
              </label>
              <input
                type="text"
                value={txHash}
                onChange={(e) => setTxHash(e.target.value)}
                placeholder={paymentMethod === 'paypal' ? 'PayPal Tx ID' : '0x...'}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {payMsg && (
              <div className="text-xs px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
                {payMsg}
              </div>
            )}

            <button
              onClick={handleSubmitPayment}
              disabled={submittingPay}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submittingPay && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Payment (${formatMoney(planAmount)})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
