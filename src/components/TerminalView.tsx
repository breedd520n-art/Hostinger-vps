import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Loader2,
  RotateCcw,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type {
  ExchangeStatusPayload,
  MarketAssetView,
  PortfolioHolding,
  TradeOrder,
} from '../types/trading';
import { formatChange, formatMoney, timeAgo } from '../data/catalog';
import { CandlestickChart } from './Charts';
import { useMarketDetail } from '../hooks/useMarketData';

interface TerminalViewProps {
  assets: MarketAssetView[];
  selectedAssetId: string;
  initialSide?: 'buy' | 'sell';
  paperCashBalance: number;
  holdings: PortfolioHolding[];
  trades: TradeOrder[];
  exchangeStatus: ExchangeStatusPayload | null;
  onSelectAssetId: (id: string) => void;
  onExecuteOrder: (params: {
    asset: MarketAssetView;
    side: 'buy' | 'sell';
    orderType: 'market' | 'limit';
    quantity: number;
    limitPrice?: number;
    executionMode: 'live' | 'desk';
  }) => Promise<string>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onCancelLiveOrder: (txid: string) => Promise<void>;
  onResetBalance: () => Promise<void>;
  onBack: () => void;
  onNavigatePartners: () => void;
}

export function TerminalView({
  assets,
  selectedAssetId,
  initialSide = 'buy',
  paperCashBalance,
  holdings,
  trades,
  exchangeStatus,
  onSelectAssetId,
  onExecuteOrder,
  onCancelOrder,
  onCancelLiveOrder,
  onResetBalance,
  onBack,
  onNavigatePartners,
}: TerminalViewProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [timeframe, setTimeframe] = useState<'15m' | '1h' | '4h' | '1d'>('1h');
  const [showEma, setShowEma] = useState(true);
  const [side, setSide] = useState<'buy' | 'sell'>(initialSide);
  const [orderType, setOrderType] = useState<'market' | 'limit'>('market');
  const liveReady = Boolean(exchangeStatus?.configured && exchangeStatus?.authorized);
  const [executionMode, setExecutionMode] = useState<'live' | 'desk'>('desk');
  const [amount, setAmount] = useState('');
  const [limitPrice, setLimitPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (liveReady) setExecutionMode('live');
  }, [liveReady]);

  useEffect(() => {
    setSide(initialSide);
  }, [initialSide, selectedAssetId]);

  const activeAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? assets[0],
    [assets, selectedAssetId]
  );

  const { detail, loading: detailLoading } = useMarketDetail(activeAsset?.id ?? 'btc', timeframe);

  if (!activeAsset) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center text-sm text-slate-400">
        Loading market terminal...
      </div>
    );
  }

  const decimals = activeAsset.category === 'forex' ? 4 : 2;
  const pricePrefix = activeAsset.category === 'forex' ? '' : '$';
  const currentPrice = activeAsset.price;
  const holding = holdings.find((h) => h.assetId === activeAsset.id);
  const heldQty = holding?.quantity ?? 0;
  const positionMarketValue = heldQty * currentPrice;
  const costBasis = holding ? holding.quantity * holding.avgBuyPrice : 0;
  const unrealizedPnl = positionMarketValue - costBasis;
  const unrealizedPct = costBasis > 0 ? (unrealizedPnl / costBasis) * 100 : 0;

  const execPrice =
    orderType === 'limit' && parseFloat(limitPrice) > 0 ? parseFloat(limitPrice) : currentPrice;
  const maxBuyQty = execPrice > 0 ? paperCashBalance / execPrice : 0;
  const parsedAmount = parseFloat(amount) || 0;
  const estTotal = parsedAmount * execPrice;

  const openOrders = trades.filter((t) => t.status === 'open');
  const historyOrders = trades.filter((t) => t.status !== 'open');

  async function handleSubmit() {
    if (!parsedAmount || parsedAmount <= 0) {
      setNotice({ text: 'Enter a valid order quantity.', isError: true });
      return;
    }
    if (orderType === 'limit' && (!limitPrice || parseFloat(limitPrice) <= 0)) {
      setNotice({ text: 'Enter a valid limit price.', isError: true });
      return;
    }

    setSubmitting(true);
    setNotice(null);
    try {
      const msg = await onExecuteOrder({
        asset: activeAsset,
        side,
        orderType,
        quantity: parsedAmount,
        limitPrice: orderType === 'limit' ? parseFloat(limitPrice) : undefined,
        executionMode,
      });
      setNotice({ text: msg, isError: false });
      setAmount('');
      if (orderType === 'limit') setLimitPrice('');
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : 'Order failed.',
        isError: true,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Markets
        </button>

        <button
          onClick={onNavigatePartners}
          className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
        >
          Link Regulated Broker for Live Cash-Back →
        </button>
      </div>

      {/* Scrolling Live Ticker */}
      <div className="overflow-hidden rounded-xl surface-card py-2.5">
        <div className="flex gap-6 animate-ticker whitespace-nowrap px-4 w-max">
          {[...assets, ...assets].map((item, idx) => {
            const isUp = item.change >= 0;
            const dec = item.category === 'forex' ? 4 : 2;
            return (
              <button
                key={`${item.id}-${idx}`}
                onClick={() => onSelectAssetId(item.id)}
                className={`flex items-center gap-2 text-xs cursor-pointer ${
                  item.id === activeAsset.id ? 'text-emerald-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{item.symbol}</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {item.category === 'forex' ? '' : '$'}
                  {formatMoney(item.price, dec)}
                </span>
                <span className={`font-mono tabular-nums ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {formatChange(item.change)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pair Header & Timeframes */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="relative">
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="surface-card rounded-xl px-4 py-2.5 flex items-center gap-3 hover:border-slate-700 transition-colors cursor-pointer"
          >
            <div className="text-left">
              <div className="font-display font-bold text-sm text-slate-100">{activeAsset.symbol}</div>
              <div className="text-xs text-slate-400">{activeAsset.name}</div>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>

          {dropdownOpen && (
            <div className="absolute top-full left-0 mt-2 w-72 max-h-80 overflow-y-auto surface-elevated rounded-xl p-2 z-40 shadow-2xl">
              {assets.map((item) => {
                const dec = item.category === 'forex' ? 4 : 2;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectAssetId(item.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      item.id === activeAsset.id
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'hover:bg-slate-800/60 text-slate-200'
                    }`}
                  >
                    <span className="font-medium">{item.symbol}</span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {item.category === 'forex' ? '' : '$'}
                      {formatMoney(item.price, dec)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="text-right font-mono tabular-nums">
            <div className="text-xl font-bold text-slate-100">
              {pricePrefix}
              {formatMoney(currentPrice, decimals)}
            </div>
            <div className={`text-xs ${activeAsset.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatChange(activeAsset.change)} (24h)
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
            {(['15m', '1h', '4h', '1d'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                  timeframe === tf
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowEma((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
              showEma
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-slate-950 border-slate-800 text-slate-400'
            }`}
          >
            EMA 9/21
          </button>
        </div>
      </div>

      {/* Main 2-Column Terminal Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-start">
        {/* Left: Chart + Order Book */}
        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3 text-xs text-slate-400">
              <span>
                {activeAsset.category === 'crypto' ? 'Kraken / CoinGecko OHLC' : 'ECB Reference Series'} · {timeframe}
              </span>
              {detailLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />}
            </div>
            <CandlestickChart
              candles={detail.candles}
              category={activeAsset.category}
              showEma={showEma}
              height={320}
            />
          </div>

          {/* Order Book */}
          <div className="surface-card rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-200">
                Order Book Depth {activeAsset.category === 'crypto' ? '(Live Kraken Feed)' : '(Spot Spread)'}
              </h3>
              <span className="text-xs text-slate-500">Click price to set Limit</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs tabular-nums">
              {/* Bids */}
              <div>
                <div className="grid grid-cols-3 text-slate-500 pb-1.5 border-b border-slate-800/80">
                  <span>Bid Price</span>
                  <span className="text-right">Size</span>
                  <span className="text-right">Total</span>
                </div>
                <div className="divide-y divide-slate-800/40">
                  {detail.bids.slice(0, 8).map((lvl, idx) => (
                    <button
                      key={`bid-${idx}`}
                      onClick={() => {
                        setOrderType('limit');
                        setLimitPrice(lvl.price.toFixed(decimals));
                      }}
                      className="w-full grid grid-cols-3 py-1.5 hover:bg-emerald-500/10 text-left transition-colors cursor-pointer"
                    >
                      <span className="text-emerald-400">
                        {pricePrefix}
                        {formatMoney(lvl.price, decimals)}
                      </span>
                      <span className="text-right text-slate-300">{lvl.size.toFixed(3)}</span>
                      <span className="text-right text-slate-500">{lvl.total.toFixed(2)}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Asks */}
              <div>
                <div className="grid grid-cols-3 text-slate-500 pb-1.5 border-b border-slate-800/80">
                  <span>Ask Price</span>
                  <span className="text-right">Size</span>
                  <span className="text-right">Total</span>
                </div>
                <div className="divide-y divide-slate-800/40">
                  {detail.asks.slice(-8).map((lvl, idx) => (
                    <button
                      key={`ask-${idx}`}
                      onClick={() => {
                        setOrderType('limit');
                        setLimitPrice(lvl.price.toFixed(decimals));
                      }}
                      className="w-full grid grid-cols-3 py-1.5 hover:bg-rose-500/10 text-left transition-colors cursor-pointer"
                    >
                      <span className="text-rose-400">
                        {pricePrefix}
                        {formatMoney(lvl.price, decimals)}
                      </span>
                      <span className="text-right text-slate-300">{lvl.size.toFixed(3)}</span>
                      <span className="text-right text-slate-500">{lvl.total.toFixed(2)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Order Ticket + Position + Balance */}
        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">Execution Venue</span>
              {liveReady ? (
                <div className="flex items-center gap-1 p-0.5 bg-slate-950 border border-slate-800 rounded-lg">
                  <button
                    onClick={() => setExecutionMode('live')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      executionMode === 'live'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400'
                    }`}
                  >
                    Kraken Live
                  </button>
                  <button
                    onClick={() => setExecutionMode('desk')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      executionMode === 'desk'
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400'
                    }`}
                  >
                    Order Desk
                  </button>
                </div>
              ) : (
                <span className="font-mono text-slate-300">
                  {exchangeStatus?.configured ? 'Owner Key Only' : 'Order Desk'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
              <button
                onClick={() => setSide('buy')}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  side === 'buy'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                BUY
              </button>
              <button
                onClick={() => setSide('sell')}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  side === 'sell'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                SELL
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['market', 'limit'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setOrderType(type)}
                  className={`py-2 rounded-xl text-xs font-medium border capitalize transition-colors cursor-pointer ${
                    orderType === type
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-800 bg-slate-950 text-slate-400'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            {orderType === 'limit' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Limit Price</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={limitPrice}
                  onChange={(e) => setLimitPrice(e.target.value)}
                  placeholder={currentPrice.toFixed(decimals)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Quantity ({activeAsset.shortTicker})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[0.25, 0.5, 0.75, 1].map((pct) => {
                const base = side === 'buy' ? maxBuyQty : heldQty;
                return (
                  <button
                    key={pct}
                    onClick={() => setAmount((base * pct).toFixed(6))}
                    className="py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs font-mono text-slate-300 cursor-pointer"
                  >
                    {pct === 1 ? 'MAX' : `${pct * 100}%`}
                  </button>
                );
              })}
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Est. Order Value</span>
                <span className="text-slate-100 font-semibold">${formatMoney(estTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Available</span>
                <span className="text-slate-300">
                  {side === 'buy'
                    ? `$${formatMoney(paperCashBalance)}`
                    : `${formatMoney(heldQty, 6)} ${activeAsset.shortTicker}`}
                </span>
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={submitting}
              className={`w-full py-3 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                side === 'buy'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-rose-500 hover:bg-rose-400 text-white'
              }`}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : side === 'buy' ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
              {side === 'buy' ? 'Buy' : 'Sell'} {activeAsset.shortTicker}
            </button>

            {notice && (
              <div
                className={`text-xs px-3.5 py-2.5 rounded-xl border ${
                  notice.isError
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {notice.text}
              </div>
            )}
          </div>

          {/* Open Position */}
          <div className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Wallet className="w-4 h-4 text-amber-400" />
              Position · {activeAsset.symbol}
            </div>
            {holding ? (
              <div className="space-y-2 text-xs font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Quantity</span>
                  <span className="text-slate-200">{formatMoney(holding.quantity, 6)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Avg. Entry</span>
                  <span className="text-slate-200">
                    {pricePrefix}
                    {formatMoney(holding.avgBuyPrice, decimals)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Market Value</span>
                  <span className="text-slate-200">${formatMoney(positionMarketValue)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-800">
                  <span className="text-slate-400 font-sans">Unrealized P&amp;L</span>
                  <span className={unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    {unrealizedPnl >= 0 ? '+' : '-'}${formatMoney(Math.abs(unrealizedPnl))} (
                    {formatChange(unrealizedPct)})
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No open position in {activeAsset.symbol}.</p>
            )}
          </div>

          {/* Desk / Exchange Balance Card */}
          <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-400">
                {executionMode === 'live' && liveReady
                  ? 'Kraken Live USD Balance'
                  : 'Available Desk Balance'}
              </div>
              <div className="text-xl font-mono font-bold text-slate-100 tabular-nums mt-0.5">
                {executionMode === 'live' && liveReady
                  ? `$${formatMoney(parseFloat(exchangeStatus?.balances?.ZUSD || exchangeStatus?.balances?.USD || '0'))}`
                  : `$${formatMoney(paperCashBalance)}`}
              </div>
            </div>
            {executionMode !== 'live' && (
              <button
                onClick={onResetBalance}
                title="Reset desk allocation to $100,000"
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                Reset $100K
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Kraken Open Orders */}
      {liveReady && exchangeStatus && exchangeStatus.openOrders.length > 0 && (
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-emerald-400">
            Live Kraken Open Orders ({exchangeStatus.openOrders.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-3 text-left font-medium">Pair</th>
                  <th className="py-2 px-3 text-left font-medium">Side</th>
                  <th className="py-2 px-3 text-right font-medium">Volume</th>
                  <th className="py-2 px-3 text-right font-medium">Price</th>
                  <th className="py-2 px-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {exchangeStatus.openOrders.map((ord) => (
                  <tr key={ord.txid}>
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-200">{ord.pair}</td>
                    <td
                      className={`py-2.5 px-3 font-bold uppercase ${
                        ord.side === 'buy' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {ord.side}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{ord.volume}</td>
                    <td className="py-2.5 px-3 text-right text-slate-200">${formatMoney(ord.price)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => onCancelLiveOrder(ord.txid)}
                        className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 font-sans cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Open Limit Orders */}
      {openOrders.length > 0 && (
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Open Limit Orders ({openOrders.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-3 text-left font-medium">Pair</th>
                  <th className="py-2 px-3 text-left font-medium">Side</th>
                  <th className="py-2 px-3 text-right font-medium">Qty</th>
                  <th className="py-2 px-3 text-right font-medium">Limit Price</th>
                  <th className="py-2 px-3 text-right font-medium">Total</th>
                  <th className="py-2 px-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {openOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-200">
                      {ord.assetSymbol}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-bold uppercase ${
                        ord.side === 'buy' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {ord.side}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {formatMoney(ord.quantity, 4)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200">
                      ${formatMoney(ord.price, ord.assetCategory === 'forex' ? 4 : 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      ${formatMoney(ord.totalValue)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => onCancelOrder(ord.id)}
                        className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 font-sans cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order History */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Recent Orders ({historyOrders.length})
        </h3>
        {historyOrders.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            No executed orders yet. Place a market or limit order above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-3 text-left font-medium">Time</th>
                  <th className="py-2 px-3 text-left font-medium">Pair</th>
                  <th className="py-2 px-3 text-left font-medium">Side</th>
                  <th className="py-2 px-3 text-left font-medium">Type</th>
                  <th className="py-2 px-3 text-right font-medium">Qty</th>
                  <th className="py-2 px-3 text-right font-medium">Fill Price</th>
                  <th className="py-2 px-3 text-right font-medium">Total</th>
                  <th className="py-2 px-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {historyOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-sans text-slate-400">
                      {ord.createdAt ? timeAgo(ord.createdAt.toMillis()) : 'just now'}
                    </td>
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-200">
                      {ord.assetSymbol}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-bold uppercase ${
                        ord.side === 'buy' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {ord.side}
                    </td>
                    <td className="py-2.5 px-3 font-sans capitalize text-slate-400">
                      {ord.orderType}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {formatMoney(ord.quantity, 4)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200">
                      ${formatMoney(ord.price, ord.assetCategory === 'forex' ? 4 : 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200">
                      ${formatMoney(ord.totalValue)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-sans capitalize text-slate-300">
                      {ord.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
