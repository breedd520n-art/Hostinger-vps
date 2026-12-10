import { useState } from 'react';
import { ArrowRight, BarChart3, Check, Loader2, ShieldCheck, TrendingUp, Zap } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import type { MarketPayload } from '../types/trading';
import { formatChange, formatMoney } from '../data/catalog';

interface AuthGateProps {
  referralCode: string | null;
  market: MarketPayload | null;
}

export function AuthGate({ referralCode, market }: AuthGateProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setBusy(false);
    }
  }

  const previewRows = market
    ? [
        { label: 'BTC / USDT', price: `$${formatMoney(market.crypto.btc?.usd)}`, change: market.crypto.btc?.change_24h ?? 0 },
        { label: 'ETH / USDT', price: `$${formatMoney(market.crypto.eth?.usd)}`, change: market.crypto.eth?.change_24h ?? 0 },
        { label: 'SOL / USDT', price: `$${formatMoney(market.crypto.sol?.usd)}`, change: market.crypto.sol?.change_24h ?? 0 },
        { label: 'EUR / USD', price: formatMoney(market.forex.eur_usd?.rate, 4), change: market.forex.eur_usd?.change_24h ?? 0 },
      ]
    : [];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col lg:flex-row">
      {/* Left Narrative & Live Market Column */}
      <div className="lg:w-1/2 p-8 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#0b101b]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-blue-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-100">
              Smart Trackerv8
            </span>
            <p className="text-xs text-slate-400">Signals, Terminal &amp; Portfolio</p>
          </div>
        </div>

        <div className="my-10 lg:my-0 space-y-6 max-w-lg">
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-100 leading-tight">
              Live market signals. Real order books and direct spot execution.
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Track 19 crypto and forex pairs in real time, monitor RSI and EMA crossover setups with Take Profit and Stop Loss levels, and execute orders directly from your trading workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="surface-card rounded-xl p-4">
              <BarChart3 className="w-4 h-4 text-emerald-400 mb-2" />
              <div className="text-xs font-semibold text-slate-200">Live Feeds</div>
              <div className="text-xs text-slate-400 mt-1">CoinGecko, Kraken &amp; ECB rates</div>
            </div>
            <div className="surface-card rounded-xl p-4">
              <Zap className="w-4 h-4 text-amber-400 mb-2" />
              <div className="text-xs font-semibold text-slate-200">Signal Engine</div>
              <div className="text-xs text-slate-400 mt-1">TP1–TP3 &amp; SL risk/reward levels</div>
            </div>
            <div className="surface-card rounded-xl p-4">
              <ShieldCheck className="w-4 h-4 text-sky-400 mb-2" />
              <div className="text-xs font-semibold text-slate-200">72h Free Trial</div>
              <div className="text-xs text-slate-400 mt-1">No charge for 3 days</div>
            </div>
          </div>

          {previewRows.length > 0 && (
            <div className="surface-card rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400 mb-3">Live Market Snapshot</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {previewRows.map((row) => (
                  <div key={row.label} className="space-y-0.5">
                    <div className="text-xs text-slate-400">{row.label}</div>
                    <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
                      {row.price}
                    </div>
                    <div
                      className={`text-xs font-mono tabular-nums ${
                        row.change >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatChange(row.change)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="text-xs text-slate-500">
          Real-time market data and non-custodial execution desk. Not investment advice.
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:w-1/2 flex items-center justify-center p-8 lg:p-14">
        <div className="w-full max-w-sm space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100 tracking-tight">
              Start your 3-day free trial
            </h2>
            <p className="text-sm text-slate-400 mt-1.5">
              Sign in with Google to access live signals, order execution, portfolio tracking, and rewards.
            </p>
          </div>

          {referralCode && (
            <div className="surface-card rounded-xl px-4 py-3 flex items-center justify-between text-xs">
              <span className="text-slate-400">Referral code applied</span>
              <span className="font-mono font-semibold text-emerald-400">{referralCode}</span>
            </div>
          )}

          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Live Kraken Spot API &amp; $100,000 order desk allocation</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Real-time RSI &amp; EMA crossover trade signals</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Mainnet pool monitor, AdSense 50/50 split &amp; alerts</span>
            </div>
          </div>

          {error && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          <button
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="w-full py-3.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="text-xs text-slate-500 text-center space-y-1">
            <p>Founded by Joel Oakley · BEZZLE BEZZLE ENT. (Reg. #15945/2026)</p>
            <p className="text-[11px] text-slate-600">Non-custodial analytical &amp; execution workspace</p>
          </div>
        </div>
      </div>
    </div>
  );
}
