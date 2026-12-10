import { ArrowLeft, Bell, Trash2, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { MarketAssetView, PortfolioHolding, PriceAlert } from '../types/trading';
import { formatChange, formatMoney } from '../data/catalog';
import { Sparkline } from './Charts';

interface PortfolioViewProps {
  holdings: PortfolioHolding[];
  assets: MarketAssetView[];
  alerts: PriceAlert[];
  paperCashBalance: number;
  onSelectAsset: (asset: MarketAssetView) => void;
  onDeleteHolding: (assetId: string) => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
  onBack: () => void;
}

export function PortfolioView({
  holdings,
  assets,
  alerts,
  paperCashBalance,
  onSelectAsset,
  onDeleteHolding,
  onDeleteAlert,
  onBack,
}: PortfolioViewProps) {
  const rows = holdings.map((h) => {
    const asset = assets.find((a) => a.id === h.assetId);
    const currentPrice = asset?.price ?? h.avgBuyPrice;
    const change = asset?.change ?? 0;
    const costBasis = h.quantity * h.avgBuyPrice;
    const marketValue = h.quantity * currentPrice;
    const pnl = marketValue - costBasis;
    const pnlPct = costBasis > 0 ? (pnl / costBasis) * 100 : 0;
    return { holding: h, asset, currentPrice, change, costBasis, marketValue, pnl, pnlPct };
  });

  const positionsValue = rows.reduce((s, r) => s + r.marketValue, 0);
  const totalCostBasis = rows.reduce((s, r) => s + r.costBasis, 0);
  const totalPnl = positionsValue - totalCostBasis;
  const totalReturnPct = totalCostBasis > 0 ? (totalPnl / totalCostBasis) * 100 : 0;
  const totalEquity = paperCashBalance + positionsValue;
  const isUp = totalPnl >= 0;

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
          Portfolio &amp; Positions
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Live mark-to-market valuation across open holdings and available desk balance.
        </p>
      </div>

      {/* Equity Summary */}
      <div className="surface-card rounded-2xl p-6 grid grid-cols-2 sm:grid-cols-4 gap-6">
        <div>
          <div className="text-xs text-slate-400">Total Equity</div>
          <div className="text-2xl font-mono font-bold text-slate-100 tabular-nums mt-1">
            ${formatMoney(totalEquity)}
          </div>
          <div className="text-xs text-slate-500 font-mono mt-0.5">
            Available: ${formatMoney(paperCashBalance)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Positions Value</div>
          <div className="text-2xl font-mono font-bold text-slate-200 tabular-nums mt-1">
            ${formatMoney(positionsValue)}
          </div>
          <div className="text-xs text-slate-500 font-mono mt-0.5">
            Cost: ${formatMoney(totalCostBasis)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Unrealized P&amp;L</div>
          <div
            className={`text-2xl font-mono font-bold tabular-nums mt-1 flex items-center gap-1.5 ${
              isUp ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {isUp ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
            {isUp ? '+' : '-'}${formatMoney(Math.abs(totalPnl))}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Position Return</div>
          <div
            className={`text-2xl font-mono font-bold tabular-nums mt-1 ${
              isUp ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatChange(totalReturnPct)}
          </div>
        </div>
      </div>

      {/* Holdings List */}
      {rows.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto">
            <Wallet className="w-6 h-6 text-slate-500" />
          </div>
          <h3 className="text-sm font-semibold text-slate-200">No open positions yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Open any market pair or execute a trade in the Trading Terminal to build your portfolio.
          </p>
          <button
            onClick={onBack}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            Browse Markets
          </button>
        </div>
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                  <th className="py-3 px-4 font-medium">Asset</th>
                  <th className="py-3 px-4 font-medium hidden md:table-cell">7d Trend</th>
                  <th className="py-3 px-4 font-medium text-right">Quantity</th>
                  <th className="py-3 px-4 font-medium text-right">Avg Entry</th>
                  <th className="py-3 px-4 font-medium text-right">Market Value</th>
                  <th className="py-3 px-4 font-medium text-right">P&amp;L</th>
                  <th className="py-3 px-4 font-medium w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums text-xs">
                {rows.map((r) => {
                  const posUp = r.pnl >= 0;
                  const dec = r.holding.assetCategory === 'forex' ? 4 : 2;
                  return (
                    <tr
                      key={r.holding.id}
                      onClick={() => r.asset && onSelectAsset(r.asset)}
                      className="hover:bg-slate-800/30 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-sans">
                        <div className="text-sm font-semibold text-slate-100">
                          {r.holding.assetSymbol}
                        </div>
                        <div
                          className={`text-xs font-mono ${
                            r.change >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatChange(r.change)} 24h
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <Sparkline
                          points={r.asset?.sparkline ?? []}
                          positive={r.change >= 0}
                          width={84}
                          height={28}
                          idSuffix={`port-${r.holding.assetId}`}
                        />
                      </td>
                      <td className="py-3 px-4 text-right text-slate-300">
                        {formatMoney(r.holding.quantity, 4)}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-300">
                        ${formatMoney(r.holding.avgBuyPrice, dec)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-100">
                        ${formatMoney(r.marketValue)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-semibold ${
                          posUp ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {posUp ? '+' : '-'}${formatMoney(Math.abs(r.pnl))} ({formatChange(r.pnlPct)})
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteHolding(r.holding.assetId);
                          }}
                          className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                          aria-label={`Remove ${r.holding.assetSymbol}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Active & Triggered Price Alerts */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Bell className="w-4 h-4 text-sky-400" />
          Price Alerts ({alerts.length})
        </div>
        {alerts.length === 0 ? (
          <p className="text-xs text-slate-500">
            No price alerts set. Click any market pair to configure an alert.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {alerts.map((al) => (
              <div
                key={al.id}
                className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-100">
                    {al.assetSymbol} · {al.direction === 'above' ? 'Above' : 'Below'}{' '}
                    <span className="font-mono tabular-nums">${formatMoney(al.targetPrice, 4)}</span>
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      al.triggered ? 'text-emerald-400 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {al.triggered ? 'Triggered on live quote' : 'Monitoring live feed'}
                  </div>
                </div>
                <button
                  onClick={() => onDeleteAlert(al.id)}
                  className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                  aria-label="Delete price alert"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
