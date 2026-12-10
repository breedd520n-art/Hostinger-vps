import { useCallback, useEffect, useState } from 'react';
import type { MarketDetailPayload, MarketPayload } from '../types/trading';

export function useMarketData() {
  const [data, setData] = useState<MarketPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMarket = useCallback(async () => {
    try {
      const res = await fetch('/api/market-data');
      if (!res.ok) throw new Error(`Market feed returned ${res.status}`);
      const json = (await res.json()) as MarketPayload;
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach market data server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMarket();
    const timer = setInterval(fetchMarket, 30_000);
    return () => clearInterval(timer);
  }, [fetchMarket]);

  return { data, loading, error, refresh: fetchMarket };
}

export function useMarketDetail(assetId: string, timeframe: string) {
  const [detail, setDetail] = useState<MarketDetailPayload>({
    candles: [],
    asks: [],
    bids: [],
    source: 'loading',
  });
  const [loading, setLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/market-detail/${encodeURIComponent(assetId)}?timeframe=${encodeURIComponent(timeframe)}`);
      if (!res.ok) throw new Error('Detail fetch failed');
      const json = (await res.json()) as MarketDetailPayload;
      setDetail(json);
    } catch {
      setDetail({ candles: [], asks: [], bids: [], source: 'error' });
    } finally {
      setLoading(false);
    }
  }, [assetId, timeframe]);

  useEffect(() => {
    loadDetail();
    const timer = setInterval(loadDetail, 20_000);
    return () => clearInterval(timer);
  }, [loadDetail]);

  return { detail, loading, refresh: loadDetail };
}
