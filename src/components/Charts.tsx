import { useMemo, useState } from 'react';
import type { CandleBar } from '../types/trading';
import { formatMoney } from '../data/catalog';

interface SparklineProps {
  points: number[];
  positive: boolean;
  width?: number;
  height?: number;
  strokeWidth?: number;
  idSuffix?: string;
}

export function Sparkline({
  points,
  positive,
  width = 88,
  height = 34,
  strokeWidth = 1.75,
  idSuffix = 's',
}: SparklineProps) {
  if (!points || points.length < 2) {
    return (
      <div
        style={{ width, height }}
        className="flex items-center justify-center text-[10px] font-mono text-slate-600"
      >
        --
      </div>
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const stepX = width / (points.length - 1);

  const coords = points.map((val, idx) => ({
    x: idx * stepX,
    y: height - ((val - min) / range) * (height - 4) - 2,
  }));

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;
  const stroke = positive ? '#10b981' : '#f43f5e';
  const gradId = `spark-${positive ? 'up' : 'down'}-${idSuffix}`;

  return (
    <svg width={width} height={height} className="overflow-visible shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.24" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface CandlestickChartProps {
  candles: CandleBar[];
  category: 'crypto' | 'forex';
  showEma?: boolean;
  height?: number;
}

function calcEmaSeries(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const result: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    result.push(values[i] * k + result[i - 1] * (1 - k));
  }
  return result;
}

export function CandlestickChart({
  candles,
  category,
  showEma = true,
  height = 300,
}: CandlestickChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const decimals = category === 'forex' ? 4 : 2;

  const chartStats = useMemo(() => {
    if (candles.length === 0) return null;
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);
    const maxPrice = Math.max(...highs);
    const minPrice = Math.min(...lows);
    const pad = (maxPrice - minPrice) * 0.08 || maxPrice * 0.005;
    const top = maxPrice + pad;
    const bottom = minPrice - pad;
    const closes = candles.map((c) => c.close);
    const ema9 = calcEmaSeries(closes, 9);
    const ema21 = calcEmaSeries(closes, 21);
    return { top, bottom, range: top - bottom || 1, ema9, ema21 };
  }, [candles]);

  if (!chartStats || candles.length === 0) {
    return (
      <div
        style={{ height }}
        className="w-full flex items-center justify-center text-xs text-slate-500 border border-slate-800/70 rounded-xl bg-[#0b101b]"
      >
        Loading historical OHLC candles...
      </div>
    );
  }

  const width = 760;
  const padLeft = 10;
  const padRight = 72;
  const padTop = 14;
  const padBottom = 22;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / candles.length;
  const candleW = Math.max(3, Math.min(11, slotW * 0.62));

  const yOf = (price: number) =>
    padTop + ((chartStats.top - price) / chartStats.range) * plotH;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const price = chartStats.top - t * chartStats.range;
    return { y: padTop + t * plotH, price };
  });

  const activeCandle = hoverIdx !== null ? candles[hoverIdx] : candles[candles.length - 1];

  const ema9Path = chartStats.ema9
    .map((val, i) => {
      const x = padLeft + i * slotW + slotW / 2;
      const y = yOf(val);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const ema21Path = chartStats.ema21
    .map((val, i) => {
      const x = padLeft + i * slotW + slotW / 2;
      const y = yOf(val);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-mono tabular-nums px-1">
        <div className="flex items-center gap-4 text-slate-400">
          <span>
            O <strong className="text-slate-200">{formatMoney(activeCandle.open, decimals)}</strong>
          </span>
          <span>
            H <strong className="text-emerald-400">{formatMoney(activeCandle.high, decimals)}</strong>
          </span>
          <span>
            L <strong className="text-rose-400">{formatMoney(activeCandle.low, decimals)}</strong>
          </span>
          <span>
            C <strong className="text-slate-200">{formatMoney(activeCandle.close, decimals)}</strong>
          </span>
        </div>
        {showEma && (
          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-amber-400">EMA 9</span>
            <span className="text-sky-400">EMA 21</span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none bg-[#0b101b] rounded-xl border border-slate-800/70"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {gridTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              stroke="rgba(148,163,184,0.09)"
              strokeDasharray="3 3"
            />
            <text
              x={width - padRight + 6}
              y={tick.y + 3}
              fill="#64748b"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {formatMoney(tick.price, decimals)}
            </text>
          </g>
        ))}

        {showEma && (
          <>
            <path d={ema21Path} fill="none" stroke="#38bdf8" strokeWidth="1.25" strokeOpacity="0.7" />
            <path d={ema9Path} fill="none" stroke="#f59e0b" strokeWidth="1.25" strokeOpacity="0.85" />
          </>
        )}

        {candles.map((c, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const isUp = c.close >= c.open;
          const color = isUp ? '#10b981' : '#f43f5e';
          const bodyTop = yOf(Math.max(c.open, c.close));
          const bodyBot = yOf(Math.min(c.open, c.close));
          const bodyH = Math.max(1.5, bodyBot - bodyTop);
          const isHovered = hoverIdx === idx;

          return (
            <g
              key={c.time + '-' + idx}
              onMouseEnter={() => setHoverIdx(idx)}
              className="cursor-crosshair"
            >
              <rect
                x={padLeft + idx * slotW}
                y={padTop}
                width={slotW}
                height={plotH}
                fill={isHovered ? 'rgba(148,163,184,0.06)' : 'transparent'}
              />
              <line
                x1={cx}
                y1={yOf(c.high)}
                x2={cx}
                y2={yOf(c.low)}
                stroke={color}
                strokeWidth="1.2"
              />
              <rect
                x={cx - candleW / 2}
                y={bodyTop}
                width={candleW}
                height={bodyH}
                fill={color}
                rx="1"
              />
            </g>
          );
        })}

        {hoverIdx !== null && (
          <line
            x1={padLeft + hoverIdx * slotW + slotW / 2}
            y1={padTop}
            x2={padLeft + hoverIdx * slotW + slotW / 2}
            y2={height - padBottom}
            stroke="rgba(148,163,184,0.35)"
            strokeDasharray="3 3"
          />
        )}

        <text
          x={padLeft}
          y={height - 6}
          fill="#64748b"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {new Date(candles[0].time).toLocaleDateString()}
        </text>
        <text
          x={width - padRight - 4}
          y={height - 6}
          textAnchor="end"
          fill="#64748b"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {new Date(candles[candles.length - 1].time).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </text>
      </svg>
    </div>
  );
}
