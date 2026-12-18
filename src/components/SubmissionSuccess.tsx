import { CheckCircle2, Download, FilePlus2, Loader2 } from 'lucide-react';
import type { CadetFormData } from '../types/cadet';
import { toEnglishDigits } from '../utils/validation';

interface SubmissionSuccessProps {
  formData: CadetFormData;
  submittedAt: string;
  webhookConfigured: boolean;
  docxByteSize: number | null;
  isGeneratingDocx: boolean;
  onDownloadDocx: () => void;
  onResetForm: () => void;
}

export function SubmissionSuccess({
  formData,
  submittedAt,
  webhookConfigured,
  docxByteSize,
  isGeneratingDocx,
  onDownloadDocx,
  onResetForm,
}: SubmissionSuccessProps) {
  const docxSizeKb = docxByteSize ? Math.max(1, Math.round(docxByteSize / 1024)) : null;

  return (
    <div
      data-testid="submission-success"
      className="no-print mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
    >
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
        <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
      </div>

      <p className="font-heading mt-4 text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
        Submission Recorded · তথ্য সফলভাবে গৃহীত হয়েছে
      </p>
      <h2 className="font-heading mt-1.5 text-2xl font-bold tracking-wide text-slate-900 dark:text-white">
        ক্যাডেট প্রোফাইল সফলভাবে সাবমিট হয়েছে
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        {webhookConfigured
          ? 'আপনার তথ্য ও ২-পৃষ্ঠার এডিটেবল Word (.docx) ফাইল (ছবি ও ডকুমেন্টসহ) Platoon Drive ও Google Sheet-এ পাঠানো হয়েছে।'
          : 'ফর্মের তথ্য সফলভাবে যাচাই ও ২-পৃষ্ঠার এডিটেবল Word (.docx) ফাইল প্রস্তুত করা হয়েছে। নিচের বাটন থেকে Word (.docx) ডাউনলোড করে রাখুন।'}
      </p>

      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm dark:border-slate-800 dark:bg-slate-950/60">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">
              ক্যাডেটের নাম (Cadet Name)
            </dt>
            <dd className="font-semibold text-slate-900 dark:text-white">{formData.nameBn}</dd>
            <dd className="text-xs text-slate-600 dark:text-slate-400">{formData.nameEn}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">
              ক্যাডেট নাম্বার (Cadet Number)
            </dt>
            <dd className="font-numeric text-[15px] text-slate-900 dark:text-white">
              {toEnglishDigits(formData.cadetNo.trim())}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">ইমেইল (Email)</dt>
            <dd className="font-medium text-slate-700 break-all dark:text-slate-200">
              {formData.email}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">
              জমাদানের সময় (Submitted At)
            </dt>
            <dd className="font-numeric text-xs text-slate-700 dark:text-slate-200">
              {submittedAt}
            </dd>
            {docxSizeKb !== null && (
              <dd className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                2-Page Word (.docx) Attached (~{docxSizeKb} KB)
              </dd>
            )}
          </div>
        </dl>
      </div>

      <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onDownloadDocx}
          disabled={isGeneratingDocx}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isGeneratingDocx ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>{isGeneratingDocx ? 'Generating Word (.docx)...' : 'Download Word (.docx)'}</span>
        </button>
        <button
          type="button"
          onClick={onResetForm}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>নতুন ক্যাডেট ফর্ম পূরণ করুন</span>
        </button>
      </div>
    </div>
  );
}
