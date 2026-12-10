import { useState } from 'react';
import { Bell, Loader2, Star, Trash2, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import type { MarketAssetView, PriceAlert } from '../types/trading';
import { formatChange, formatMoney } from '../data/catalog';
import { CandlestickChart, Sparkline } from './Charts';
import { useMarketDetail } from '../hooks/useMarketData';

interface AssetDetailModalProps {
  asset: MarketAssetView;
  watched: boolean;
  alerts: PriceAlert[];
  onToggleWatch: (assetId: string) => Promise<void>;
  onAddPosition: (asset: MarketAssetView, quantity: number, avgPrice: number) => Promise<void>;
  onCreateAlert: (asset: MarketAssetView, targetPrice: number, direction: 'above' | 'below') => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
  onClose: () => void;
}

export function AssetDetailModal({
  asset,
  watched,
  alerts,
  onToggleWatch,
  onAddPosition,
  onCreateAlert,
  onDeleteAlert,
  onClose,
}: AssetDetailModalProps) {
  const [tab, setTab] = useState<'chart' | 'position' | 'alert'>('chart');
  const [qty, setQty] = useState('');
  const [avgPrice, setAvgPrice] = useState(asset.price.toString());
  const [alertPrice, setAlertPrice] = useState(asset.price.toString());
  const [direction, setDirection] = useState<'above' | 'below'>('above');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { detail } = useMarketDetail(asset.id, '1h');
  const decimals = asset.category === 'forex' ? 4 : 2;
  const isUp = asset.change >= 0;
  const assetAlerts = alerts.filter((a) => a.assetId === asset.id);

  async function handleSavePosition() {
    const parsedQty = parseFloat(qty);
    const parsedPrice = parseFloat(avgPrice);
    if (!parsedQty || parsedQty <= 0 || !parsedPrice || parsedPrice <= 0) {
      setFeedback('Enter a valid quantity and entry price.');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await onAddPosition(asset, parsedQty, parsedPrice);
      setQty('');
      setFeedback('Position saved to your portfolio.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save position.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAlert() {
    const parsedTarget = parseFloat(alertPrice);
    if (!parsedTarget || parsedTarget <= 0) {
      setFeedback('Enter a valid target price.');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await onCreateAlert(asset, parsedTarget, direction);
      setFeedback('Price alert saved. It triggers automatically on live ticks.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save alert.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto surface-elevated rounded-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-slate-100">{asset.symbol}</h2>
              <span
                className={`text-xs font-mono font-semibold tabular-nums ${
                  isUp ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatChange(asset.change)}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {asset.name} · {asset.category === 'crypto' ? 'Crypto Spot' : 'Forex Pair'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xl font-mono font-bold text-slate-100 tabular-nums">
                {asset.category === 'forex' ? '' : '$'}
                {formatMoney(asset.price, decimals)}
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onToggleWatch(asset.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              watched
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${watched ? 'fill-amber-400 text-amber-400' : ''}`} />
            {watched ? 'Watching' : 'Add to Watchlist'}
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-950/60 border border-slate-800 rounded-xl ml-auto">
            {(['chart', 'position', 'alert'] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === t
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t === 'chart' ? 'Chart' : t === 'position' ? 'Add Position' : 'Price Alerts'}
              </button>
            ))}
          </div>
        </div>

        {tab === 'chart' && (
          <div className="space-y-4">
            {detail.candles.length > 0 ? (
              <CandlestickChart candles={detail.candles} category={asset.category} height={240} />
            ) : (
              <div className="p-4 rounded-xl bg-[#0b101b] border border-slate-800/80 flex items-center justify-center">
                <Sparkline
                  points={asset.sparkline}
                  positive={isUp}
                  width={560}
                  height={140}
                  strokeWidth={2}
                  idSuffix={`modal-${asset.id}`}
                />
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="surface-card rounded-xl p-3">
                <div className="text-xs text-slate-400 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  24h High
                </div>
                <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums mt-1">
                  {asset.category === 'forex' ? '' : '$'}
                  {formatMoney(asset.high24h, decimals)}
                </div>
              </div>
              <div className="surface-card rounded-xl p-3">
                <div className="text-xs text-slate-400 flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
                  24h Low
                </div>
                <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums mt-1">
                  {asset.category === 'forex' ? '' : '$'}
                  {formatMoney(asset.low24h, decimals)}
                </div>
              </div>
              <div className="surface-card rounded-xl p-3">
                <div className="text-xs text-slate-400">24h Change</div>
                <div
                  className={`text-sm font-mono font-semibold tabular-nums mt-1 ${
                    isUp ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatChange(asset.change)}
                </div>
              </div>
              <div className="surface-card rounded-xl p-3">
                <div className="text-xs text-slate-400">24h Volume</div>
                <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums mt-1">
                  {asset.volume24h > 0 ? `$${(asset.volume24h / 1_000_000).toFixed(1)}M` : 'ECB Spot'}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'position' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-400">
              Record a portfolio holding for {asset.symbol} to track live mark-to-market unrealized P&amp;L.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Quantity ({asset.shortTicker})</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="0.50"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Avg. Entry Price</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={avgPrice}
                  onChange={(e) => setAvgPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <button
              onClick={handleSavePosition}
              disabled={saving}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
              Save Position
            </button>
          </div>
        )}

        {tab === 'alert' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setDirection('above')}
                className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                  direction === 'above'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                    : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                Crosses Above
              </button>
              <button
                onClick={() => setDirection('below')}
                className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                  direction === 'below'
                    ? 'bg-rose-500/15 text-rose-400 border-rose-500/40'
                    : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                Crosses Below
              </button>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Target Price</label>
              <input
                type="number"
                step="any"
                min="0"
                value={alertPrice}
                onChange={(e) => setAlertPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
            <button
              onClick={handleSaveAlert}
              disabled={saving}
              className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
              Create Price Alert
            </button>

            {assetAlerts.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="text-xs font-medium text-slate-400">Your Alerts for {asset.symbol}</div>
                {assetAlerts.map((al) => (
                  <div
                    key={al.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    <div>
                      <span className="font-medium text-slate-200">
                        {al.direction === 'above' ? 'Above' : 'Below'}{' '}
                        <span className="font-mono tabular-nums">
                          {asset.category === 'forex' ? '' : '$'}
                          {formatMoney(al.targetPrice, decimals)}
                        </span>
                      </span>
                      <span className="text-slate-500 ml-2">
                        · {al.triggered ? 'Triggered' : 'Watching'}
                      </span>
                    </div>
                    <button
                      onClick={() => onDeleteAlert(al.id)}
                      className="text-slate-500 hover:text-rose-400 p-1"
                      aria-label="Delete alert"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {feedback && (
          <div className="text-xs px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
}
