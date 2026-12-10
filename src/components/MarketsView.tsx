import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  RefreshCw,
  Search,
  Share2,
  Star,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { MarketAssetView, MarketPayload, PriceAlert, TechnicalSignal } from '../types/trading';
import { formatChange, formatMoney } from '../data/catalog';
import { Sparkline } from './Charts';
import { AdSenseBanner } from './AdSenseBanner';

interface MarketsViewProps {
  assets: MarketAssetView[];
  market: MarketPayload | null;
  watchlist: string[];
  alerts: PriceAlert[];
  referralCode: string;
  onToggleWatch: (assetId: string) => Promise<void>;
  onSelectAsset: (asset: MarketAssetView) => void;
  onRefresh: () => void;
  onOpenSignalTerminal: (signal: TechnicalSignal) => void;
  onClaimAdImpression: () => Promise<void>;
}

export function MarketsView({
  assets,
  market,
  watchlist,
  referralCode,
  onToggleWatch,
  onSelectAsset,
  onRefresh,
  onOpenSignalTerminal,
  onClaimAdImpression,
}: MarketsViewProps) {
  const [category, setCategory] = useState<'crypto' | 'forex'>('crypto');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter(
      (a) =>
        a.category === category &&
        (q === '' || a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
    );
  }, [assets, category, search]);

  const sortedByChange = useMemo(
    () => [...assets].sort((a, b) => b.change - a.change),
    [assets]
  );
  const topGainers = sortedByChange.slice(0, 3);
  const topLosers = sortedByChange.slice(-3).reverse();
  const watchedAssets = assets.filter((a) => watchlist.includes(a.id));
  const gainersCount = assets.filter((a) => a.change >= 0).length;
  const losersCount = assets.filter((a) => a.change < 0).length;
  const topSignal = market?.signals?.[0] ?? null;

  const shareUrl = `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`;

  function handleCopyRef() {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100 tracking-tight">
            Live Markets
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time quotes across {assets.length} pairs ·{' '}
            {market?.source === 'fallback' ? 'Cached baseline' : 'Live CoinGecko & ECB feed'}
          </p>
        </div>

        <button
          onClick={onRefresh}
          className="px-4 py-2 rounded-xl surface-card hover:border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
          Refresh Feed
        </button>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Tracked Pairs</div>
          <div className="text-xl font-mono font-bold text-slate-100 tabular-nums mt-1">
            {assets.length}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">24h Gainers</div>
          <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
            {gainersCount}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">24h Losers</div>
          <div className="text-xl font-mono font-bold text-rose-400 tabular-nums mt-1">
            {losersCount}
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Watchlist</div>
          <div className="text-xl font-mono font-bold text-amber-400 tabular-nums mt-1">
            {watchedAssets.length}
          </div>
        </div>
      </div>

      {/* Top Signal Spotlight */}
      {topSignal && (
        <div className="surface-card rounded-xl p-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Top Technical Setup</span>
              <span aria-hidden="true">·</span>
              <span className={topSignal.side === 'BUY' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {topSignal.side} {topSignal.symbol}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{topSignal.confidence}% conf.</span>
            </div>
            <p className="text-xs text-slate-300 truncate">{topSignal.note}</p>
          </div>
          <button
            onClick={() => onOpenSignalTerminal(topSignal)}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Trade in Terminal
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Movers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="surface-card rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-3">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Top Gainers
          </div>
          <div className="divide-y divide-slate-800/70">
            {topGainers.map((item) => (
              <button
                key={item.id}
                onClick={() => onSelectAsset(item)}
                className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-800/30 px-2 rounded-lg transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-100">{item.symbol}</div>
                  <div className="text-xs text-slate-500">{item.name}</div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-slate-200">
                    {item.category === 'forex' ? '' : '$'}
                    {formatMoney(item.price, item.category === 'forex' ? 4 : 2)}
                  </div>
                  <div className="text-xs text-emerald-400">{formatChange(item.change)}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-3">
            <TrendingDown className="w-4 h-4 text-rose-400" />
            Top Losers
          </div>
          <div className="divide-y divide-slate-800/70">
            {topLosers.map((item) => (
              <button
                key={item.id}
                onClick={() => onSelectAsset(item)}
                className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-800/30 px-2 rounded-lg transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-100">{item.symbol}</div>
                  <div className="text-xs text-slate-500">{item.name}</div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-slate-200">
                    {item.category === 'forex' ? '' : '$'}
                    {formatMoney(item.price, item.category === 'forex' ? 4 : 2)}
                  </div>
                  <div className="text-xs text-rose-400">{formatChange(item.change)}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Category Switch + Search */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
          <button
            onClick={() => setCategory('crypto')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === 'crypto'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Crypto (12)
          </button>
          <button
            onClick={() => setCategory('forex')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === 'forex'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Forex (7)
          </button>
        </div>

        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter pairs..."
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Market Pairs Table */}
      <div className="surface-card rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                <th className="py-3 px-4 font-medium w-10">Watch</th>
                <th className="py-3 px-4 font-medium">Pair</th>
                <th className="py-3 px-4 font-medium hidden md:table-cell">Trend</th>
                <th className="py-3 px-4 font-medium text-right">Last Price</th>
                <th className="py-3 px-4 font-medium text-right">24h Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                    No matching pairs found.
                  </td>
                </tr>
              ) : (
                filtered.map((asset) => {
                  const isUp = asset.change >= 0;
                  const isWatched = watchlist.includes(asset.id);
                  const dec = asset.category === 'forex' ? 4 : 2;
                  return (
                    <tr
                      key={asset.id}
                      onClick={() => onSelectAsset(asset)}
                      className="hover:bg-slate-800/30 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatch(asset.id);
                          }}
                          aria-label={`Toggle watchlist for ${asset.symbol}`}
                          className="p-1 text-slate-500 hover:text-amber-400 transition-colors"
                        >
                          <Star
                            className={`w-4 h-4 ${isWatched ? 'fill-amber-400 text-amber-400' : ''}`}
                          />
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm font-semibold text-slate-100">{asset.symbol}</div>
                        <div className="text-xs text-slate-500">{asset.name}</div>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <Sparkline
                          points={asset.sparkline}
                          positive={isUp}
                          width={96}
                          height={28}
                          idSuffix={`row-${asset.id}`}
                        />
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-slate-100 tabular-nums">
                        {asset.category === 'forex' ? '' : '$'}
                        {formatMoney(asset.price, dec)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                          isUp ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatChange(asset.change)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Refer & Earn Compact Card */}
      <div className="surface-card rounded-xl p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Share2 className="w-4 h-4 text-emerald-400" />
            Refer &amp; Earn · 20% Commission
          </div>
          <p className="text-xs text-slate-400">
            Share your link to earn 20% on converted subscriptions plus 1 bonus month when referrals upgrade.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <code className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-300">
            {referralCode}
          </code>
          <button
            onClick={handleCopyRef}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>
      </div>

      {/* Google AdSense Placement (50/50 Revenue Split) */}
      <AdSenseBanner onAdDisplayed={onClaimAdImpression} />
    </div>
  );
}
