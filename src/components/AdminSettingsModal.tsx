import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Settings, X } from 'lucide-react';

interface AdminSettingsModalProps {
  isOpen: boolean;
  currentUrl: string;
  defaultConstantUrl: string;
  onSaveUrl: (url: string) => void;
  onClose: () => void;
}

export function AdminSettingsModal({
  isOpen,
  currentUrl,
  defaultConstantUrl,
  onSaveUrl,
  onClose,
}: AdminSettingsModalProps) {
  const [draftUrl, setDraftUrl] = useState(currentUrl);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraftUrl(currentUrl);
      setSavedFeedback(false);
    }
  }, [isOpen, currentUrl]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveUrl(draftUrl.trim());
    setSavedFeedback(true);
    setTimeout(() => {
      onClose();
    }, 500);
  };

  const handleReset = () => {
    setDraftUrl(defaultConstantUrl);
    onSaveUrl(defaultConstantUrl);
    setSavedFeedback(false);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-settings-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 text-red-700 dark:text-red-400" aria-hidden="true" />
            <div>
              <h2
                id="admin-settings-title"
                className="font-heading text-lg font-bold tracking-wide text-slate-900 dark:text-white"
              >
                Admin Settings · Google Apps Script Webhook
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Google Sheets ও Google Drive সংযোগের জন্য Web App URL সেট করুন
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Settings"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="appsScriptWebhookInput"
              className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Apps Script Web App URL
            </label>
            <input
              id="appsScriptWebhookInput"
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-red-500"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              এই ব্রাউজারে{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800 dark:text-slate-200">
                localStorage
              </code>
              -এ সংরক্ষিত থাকবে। খালি থাকলে কোডের{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800 dark:text-slate-200">
                APPS_SCRIPT_WEBHOOK_URL
              </code>{' '}
              কনস্ট্যান্ট ব্যবহৃত হবে।
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              POST Payload Keys Sent to Apps Script:
            </p>
            <p className="mt-1 font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              submittedAt, cadetNo, rank, nicknameBn, nicknameEn, nameBn, nameEn, fatherNameBn, fatherNameEn, motherNameBn, motherNameEn, parentsPhone, sscReg, hscReg, email, presentAddressBn, permanentAddressBn, skillsBn, annualIncome, workplaceAddressBn, siblings, jobHistory, medicalHistory, docxBase64
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-red-800"
              >
                {savedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save Webhook URL</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
