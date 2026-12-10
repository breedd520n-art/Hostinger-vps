import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ShieldAlert, Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { TechnicalSignal } from '../types/trading';
import { formatMoney, timeAgo } from '../data/catalog';

interface SignalsViewProps {
  signals: TechnicalSignal[];
  onBack: () => void;
  onTradeSignal: (signal: TechnicalSignal) => void;
}

export function SignalsView({ signals, onBack, onTradeSignal }: SignalsViewProps) {
  const [filter, setFilter] = useState<'all' | 'buy' | 'sell' | 'crypto' | 'forex'>('all');

  const filtered = useMemo(() => {
    return signals.filter((s) => {
      if (filter === 'buy') return s.side === 'BUY';
      if (filter === 'sell') return s.side === 'SELL';
      if (filter === 'crypto') return s.category === 'crypto';
      if (filter === 'forex') return s.category === 'forex';
      return true;
    });
  }, [signals, filter]);

  const buyCount = signals.filter((s) => s.side === 'BUY').length;
  const sellCount = signals.filter((s) => s.side === 'SELL').length;
  const avgConfidence =
    signals.length > 0
      ? Math.round(signals.reduce((sum, s) => sum + s.confidence, 0) / signals.length)
      : 0;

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
          Technical Trade Signals
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Computed from live hourly price series using RSI(14), EMA(9/21), and volatility-calibrated Take Profit &amp; Stop Loss targets.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Setups</div>
          <div className="text-xl font-mono font-bold text-slate-100 tabular-nums mt-1">
            {signals.length}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Buy Signals</div>
          <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
            {buyCount}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Sell Signals</div>
          <div className="text-xl font-mono font-bold text-rose-400 tabular-nums mt-1">
            {sellCount}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Avg. Confidence</div>
          <div className="text-xl font-mono font-bold text-amber-400 tabular-nums mt-1">
            {avgConfidence}%
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit overflow-x-auto max-w-full">
        {(
          [
            { key: 'all', label: 'All Signals' },
            { key: 'buy', label: 'Buy' },
            { key: 'sell', label: 'Sell' },
            { key: 'crypto', label: 'Crypto' },
            { key: 'forex', label: 'Forex' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === tab.key
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center text-sm text-slate-400">
          No signals match the active filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((sig) => {
            const isBuy = sig.side === 'BUY';
            const dec = sig.category === 'forex' ? 4 : 2;
            const prefix = sig.category === 'forex' ? '' : '$';
            const tp1Pct = ((sig.takeProfit1 - sig.entry) / sig.entry) * 100;
            const tp2Pct = ((sig.takeProfit2 - sig.entry) / sig.entry) * 100;
            const tp3Pct = ((sig.takeProfit3 - sig.entry) / sig.entry) * 100;
            const slPct = ((sig.stopLoss - sig.entry) / sig.entry) * 100;

            return (
              <div key={sig.id} className="surface-card rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isBuy
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                      }`}
                    >
                      {isBuy ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-base text-slate-100">
                          {sig.symbol}
                        </span>
                        <span
                          className={`text-xs font-bold ${
                            isBuy ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {sig.side}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {sig.name} · {sig.category === 'crypto' ? 'Crypto' : 'Forex'} · RSI(14){' '}
                        <span className="font-mono text-slate-200">{sig.rsi14}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-mono font-bold text-amber-400 tabular-nums">
                      {sig.confidence}% conf.
                    </div>
                    <div className="text-xs text-slate-500">{timeAgo(sig.createdAt)}</div>
                  </div>
                </div>

                {/* Entry + Risk/Reward */}
                <div className="flex items-center justify-between py-2.5 px-3.5 rounded-xl bg-slate-950 border border-slate-800/80 text-xs">
                  <span className="text-slate-400">Entry Price</span>
                  <span className="font-mono font-bold text-slate-100 tabular-nums">
                    {prefix}
                    {formatMoney(sig.entry, dec)}
                  </span>
                </div>

                {/* TP & SL */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                      <Target className="w-3.5 h-3.5" />
                      Take Profit
                    </div>
                    {[
                      { label: 'TP1', val: sig.takeProfit1, pct: tp1Pct },
                      { label: 'TP2', val: sig.takeProfit2, pct: tp2Pct },
                      { label: 'TP3', val: sig.takeProfit3, pct: tp3Pct },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between font-mono tabular-nums">
                        <span className="text-slate-400">{row.label}</span>
                        <span className="text-slate-200">
                          {prefix}
                          {formatMoney(row.val, dec)}{' '}
                          <span className="text-emerald-400">
                            ({row.pct >= 0 ? '+' : ''}
                            {row.pct.toFixed(2)}%)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-rose-400 font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Stop Loss
                    </div>
                    <div className="flex items-center justify-between font-mono tabular-nums">
                      <span className="text-slate-400">SL</span>
                      <span className="text-slate-200">
                        {prefix}
                        {formatMoney(sig.stopLoss, dec)}{' '}
                        <span className="text-rose-400">
                          ({slPct >= 0 ? '+' : ''}
                          {slPct.toFixed(2)}%)
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-rose-500/15">
                      <span className="text-slate-400">Risk / Reward</span>
                      <span className="font-mono font-bold text-slate-100 tabular-nums">
                        1:{sig.riskRewardRatio}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-400 leading-relaxed flex-1">{sig.note}</p>
                  <button
                    onClick={() => onTradeSignal(sig)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Trade Setup
                    <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-slate-500 text-center">
        Live technical indicator signals — market analysis only, not investment advice.
      </p>
    </div>
  );
}
