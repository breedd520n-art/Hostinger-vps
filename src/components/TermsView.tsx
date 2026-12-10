import { useState } from 'react';
import { ArrowLeft, Award, Building2, ExternalLink, FileText, MapPin, ShieldCheck } from 'lucide-react';
import { TERMS_SECTIONS } from '../data/catalog';

const CERTIFICATE_PDF_PATH = '/assets/aistudio/Certificate_Tue_Oct_27_2026_b7f8b79a.pdf';

export function TermsView({ onBack }: { onBack: () => void }) {
  const [showCertificate, setShowCertificate] = useState(false);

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
            Terms of Service &amp; Corporate Registration
          </h1>
          <p className="text-xs text-slate-400">
            Smart Trackerv8 · Founded by Joel Oakley · Operated by BEZZLE BEZZLE ENT.
          </p>
        </div>
      </div>

      {/* Founder & Registered Business Card */}
      <div className="surface-card rounded-2xl p-6 border border-emerald-500/25 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-slate-100">
                  Founder: Joel Samuel Oakley
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Verified Registration #15945/2026
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Registered Proprietor of <strong className="text-slate-200">&ldquo;BEZZLE BEZZLE ENT.&rdquo;</strong> under the Registration of Business Names Act
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCertificate((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer transition-colors"
            >
              {showCertificate ? 'Hide Certificate' : 'Preview Certificate'}
            </button>
            <a
              href={CERTIFICATE_PDF_PATH}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5"
            >
              Open PDF
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-1">
            <div className="text-slate-400 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              Business Entity &amp; Status
            </div>
            <div className="text-slate-100 font-semibold">BEZZLE BEZZLE ENT.</div>
            <div className="text-slate-400 font-mono text-[11px]">
              Reg. No. 15945/2026 · Valid Oct 23, 2026 – Oct 24, 2029
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-1">
            <div className="text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              Principal Place of Business
            </div>
            <div className="text-slate-100 font-medium">
              Spring Pass, Yallahs P.O., Saint Thomas, Jamaica
            </div>
            <div className="text-slate-400 text-[11px] flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              Verify at{' '}
              <a
                href="https://www.orcjamaica.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 underline"
              >
                www.orcjamaica.com
              </a>
            </div>
          </div>
        </div>

        {showCertificate && (
          <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
            <iframe
              src={CERTIFICATE_PDF_PATH}
              title="Certificate of Registration — BEZZLE BEZZLE ENT. (Joel Samuel Oakley)"
              className="w-full h-[520px] bg-white"
            />
          </div>
        )}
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
