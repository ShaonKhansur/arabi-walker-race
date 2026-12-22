import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

export const PWAUpdateBanner: React.FC = () => {
  const [updateFn, setUpdateFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ updateSW?: (reloadPage?: boolean) => Promise<void> }>).detail;
      if (detail?.updateSW) {
        setUpdateFn(() => detail.updateSW!);
        setDismissed(false);
      }
    };
    window.addEventListener('pwa-update-available', handler);
    return () => window.removeEventListener('pwa-update-available', handler);
  }, []);

  if (!updateFn || dismissed) return null;

  return (
    <div
      data-no-jump="true"
      className="fixed bottom-20 left-3 right-3 z-50 max-w-sm mx-auto font-bengali animate-in fade-in slide-in-from-bottom-3 duration-300"
    >
      <div className="glass-panel p-3 rounded-2xl border border-emerald-400/50 bg-slate-900/95 shadow-2xl flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
            <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin" />
          </div>
          <div className="text-left min-w-0">
            <div className="text-xs font-extrabold text-emerald-300 truncate">
              ✨ গেমের নতুন আপডেট এসেছে!
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              এক ট্যাপেই নতুন ভার্সন চালু করুন
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => updateFn(true)}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-extrabold shadow border border-emerald-300/40 active:scale-95 transition"
          >
            আপডেট
          </button>
          <button
            onClick={() => setDismissed(true)}
            aria-label="Close update notice"
            className="w-7 h-7 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white flex items-center justify-center active:scale-90 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
