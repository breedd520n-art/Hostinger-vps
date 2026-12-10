import { ArrowLeft, FileText } from 'lucide-react';
import { TERMS_SECTIONS } from '../data/catalog';

export function TermsView({ onBack }: { onBack: () => void }) {
  return (
    <div className="space-y-6 max-w-3xl">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Markets
      </button>

      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl surface-card flex items-center justify-center">
          <FileText className="w-5 h-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100 tracking-tight">
            Terms of Service
          </h1>
          <p className="text-xs text-slate-400">Smart Trackerv8 · Founded by Joel Oakley</p>
        </div>
      </div>

      <div className="space-y-4">
        {TERMS_SECTIONS.map((sec) => (
          <div key={sec.n} className="surface-card rounded-2xl p-6 space-y-2">
            <h2 className="text-sm font-semibold text-slate-100">
              {String(sec.n).padStart(2, '0')}. {sec.title}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">{sec.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
