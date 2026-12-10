import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const DEFAULT_ADSENSE_CLIENT_ID = 'ca-pub-8228982942202142';

interface AdSenseBannerProps {
  slotId?: string;
  onAdDisplayed?: () => void;
}

export function AdSenseBanner({ slotId, onAdDisplayed }: AdSenseBannerProps) {
  const rawClient = (import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined)?.trim() || '';
  const clientMatch = rawClient.match(/ca-pub-\d+/i);
  const clientId = clientMatch ? clientMatch[0] : DEFAULT_ADSENSE_CLIENT_ID;
  const resolvedSlot =
    slotId || (import.meta.env.VITE_ADSENSE_SLOT_ID as string | undefined)?.trim() || '';
  const pushedRef = useRef(false);

  const hasClient = Boolean(clientId && clientId.startsWith('ca-pub-'));
  const hasSlot = Boolean(resolvedSlot);

  useEffect(() => {
    if (!hasClient) return;

    const existing = document.querySelector(
      'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
    );
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
      document.head.appendChild(script);
    }

    if (hasSlot && !pushedRef.current) {
      pushedRef.current = true;
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
        onAdDisplayed?.();
      } catch {
        // AdSense blocked or offline
      }
    }
  }, [hasClient, hasSlot, clientId, onAdDisplayed]);

  return (
    <div className="surface-card rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-medium text-slate-200">Google AdSense</span>
          <span aria-hidden="true">·</span>
          <span>50/50 Revenue Split (User / App)</span>
        </div>
        <span className="text-xs font-mono text-emerald-400">
          {hasSlot ? 'Display Unit Active' : `Auto Ads Active (${clientId})`}
        </span>
      </div>

      {hasSlot ? (
        <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800/80 min-h-[100px] flex items-center justify-center">
          <ins
            className="adsbygoogle block w-full"
            data-ad-client={clientId}
            data-ad-slot={resolvedSlot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div className="rounded-xl bg-slate-950 border border-slate-800/80 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
          <div className="text-slate-400">
            Google AdSense site tag (<code className="font-mono text-slate-200">{clientId}</code>) and{' '}
            <code className="font-mono text-slate-200">/ads.txt</code> are active. Optionally set{' '}
            <code className="font-mono text-slate-200">VITE_ADSENSE_SLOT_ID</code> for manual inline display units.
          </div>
          <span className="font-mono text-emerald-400 shrink-0">50% User · 50% App</span>
        </div>
      )}
    </div>
  );
}
