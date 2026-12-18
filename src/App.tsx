import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  Loader2,
  Moon,
  Send,
  Settings,
  Sun,
} from 'lucide-react';
import { A4DocumentPreview } from './components/A4DocumentPreview';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { BnccCrest } from './components/BnccCrest';
import { CadetForm } from './components/CadetForm';
import { SubmissionSuccess } from './components/SubmissionSuccess';
import { useTheme } from './context/ThemeContext';
import type { CadetFormData, ExtractedDocumentData, ValidationErrors } from './types/cadet';
import { generateCadetDocx } from './utils/docxGenerator';
import {
  INITIAL_CADET_FORM,
  buildSubmissionPayload,
  calculateFormCompletion,
  validateCadetForm,
} from './utils/validation';

// ============================================================================
// GOOGLE APPS SCRIPT WEBHOOK & ADMIN ACCESS CONFIGURATION
// ============================================================================
const APPS_SCRIPT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzEeBnMaXq-eOeHJxZC6NA4kjqoWJKUdF2w46hQJiQENL5rJu8ZpgVB3dUHNvOin9MTNg/exec';

// অ্যাডমিন বাটন দেখার জন্য গোপন URL প্যারামিটার কী (?admin=bncc2026)
const ADMIN_SECRET_KEY = 'bncc2026';

const WEBHOOK_STORAGE_KEY = 'mu_bncc_apps_script_webhook_url';

type WorkspaceViewMode = 'form' | 'preview';

export default function App() {
  const { theme, toggleTheme } = useTheme();

  const [formData, setFormData] = useState<CadetFormData>(INITIAL_CADET_FORM);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>('form');

  // URL-এ ?admin=bncc2026 থাকলেই কেবল Admin Settings বাটনটি দেখাবে
  const [isAdminMode] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('admin') === ADMIN_SECRET_KEY;
    } catch {
      return false;
    }
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(WEBHOOK_STORAGE_KEY);
      return saved && saved.trim() ? saved : APPS_SCRIPT_WEBHOOK_URL;
    } catch {
      return APPS_SCRIPT_WEBHOOK_URL;
    }
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStageLabel, setSubmitStageLabel] = useState<string | null>(null);
  const [isGeneratingDocx, setIsGeneratingDocx] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [docxError, setDocxError] = useState<string | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [docxByteSize, setDocxByteSize] = useState<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(WEBHOOK_STORAGE_KEY, webhookUrl);
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }, [webhookUrl]);

  // সিক্রেট কিবোর্ড শর্টকাট: Ctrl+Shift+A (বা Mac-এ Cmd+Shift+A) চাপলে Admin Settings খুলবে
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsSettingsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleFieldChange = <K extends keyof CadetFormData>(
    field: K,
    value: CadetFormData[K]
  ) => {
    setFormData((prev) => {
      const next: CadetFormData = { ...prev, [field]: value };
      if (field === 'sameAsPresentAddress') {
        if (value === true) {
          next.permanentAddressBn = prev.presentAddressBn;
        }
      } else if (field === 'presentAddressBn' && prev.sameAsPresentAddress) {
        next.permanentAddressBn = String(value);
      } else if (field === 'permanentAddressBn' && prev.sameAsPresentAddress) {
        next.sameAsPresentAddress = false;
      }
      return next;
    });

    setErrors((prev) => {
      const next = { ...prev };
      let changed = false;
      if (next[field]) {
        delete next[field];
        changed = true;
      }
      if (
        ((field === 'sameAsPresentAddress' && value === true && formData.presentAddressBn.trim()) ||
          (field === 'presentAddressBn' && formData.sameAsPresentAddress && String(value).trim())) &&
        next.permanentAddressBn
      ) {
        delete next.permanentAddressBn;
        changed = true;
      }
      return changed ? next : prev;
    });
  };

  const handleApplyAiExtraction = (extracted: ExtractedDocumentData) => {
    const toUpper = (val?: string) => (val ? val.trim().toUpperCase() : '');
    const nameEnUpper = toUpper(extracted.nameEn);
    const fatherNameEnUpper = toUpper(extracted.fatherNameEn);
    const motherNameEnUpper = toUpper(extracted.motherNameEn);

    setFormData((prev) => ({
      ...prev,
      nameBn: extracted.nameBn ? extracted.nameBn.trim() : prev.nameBn,
      nameEn: nameEnUpper || prev.nameEn,
      fatherNameBn: extracted.fatherNameBn ? extracted.fatherNameBn.trim() : prev.fatherNameBn,
      fatherNameEn: fatherNameEnUpper || prev.fatherNameEn,
      motherNameBn: extracted.motherNameBn ? extracted.motherNameBn.trim() : prev.motherNameBn,
      motherNameEn: motherNameEnUpper || prev.motherNameEn,
      presentAddressBn: extracted.presentAddressBn
        ? extracted.presentAddressBn.trim()
        : prev.presentAddressBn,
      permanentAddressBn: extracted.permanentAddressBn
        ? extracted.permanentAddressBn.trim()
        : prev.permanentAddressBn,
      sameAsPresentAddress: extracted.permanentAddressBn ? false : prev.sameAsPresentAddress,
    }));

    setErrors((prev) => {
      const next = { ...prev };
      if (extracted.nameBn) delete next.nameBn;
      if (nameEnUpper) delete next.nameEn;
      if (extracted.fatherNameBn) delete next.fatherNameBn;
      if (fatherNameEnUpper) delete next.fatherNameEn;
      if (extracted.motherNameBn) delete next.motherNameBn;
      if (motherNameEnUpper) delete next.motherNameEn;
      if (extracted.presentAddressBn) delete next.presentAddressBn;
      if (extracted.permanentAddressBn) delete next.permanentAddressBn;
      return next;
    });
  };

  const handleDownloadDocx = async () => {
    setDocxError(null);
    setIsGeneratingDocx(true);
    try {
      const result = await generateCadetDocx(formData);
      result.download();
    } catch (err) {
      setDocxError(
        err instanceof Error
          ? `Word (.docx) তৈরিতে সমস্যা হয়েছে: ${err.message}`
          : 'Word (.docx) তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    } finally {
      setIsGeneratingDocx(false);
    }
  };

  const handleProceedToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setDocxError(null);

    const validationErrors = validateCadetForm(formData);
    setErrors(validationErrors);

    const errorKeys = Object.keys(validationErrors) as Array<keyof CadetFormData>;
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const targetEl =
        document.getElementById(firstKey) ||
        document.getElementById(`${firstKey}Upload`) ||
        document.getElementById('section-personal');
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setViewMode('preview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToForm = () => {
    if (isSubmitting) return;
    setSubmitError(null);
    setViewMode('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmSubmit = async () => {
    setSubmitError(null);
    setDocxError(null);

    const validationErrors = validateCadetForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setViewMode('form');
      return;
    }

    const activeWebhook = webhookUrl.trim() || APPS_SCRIPT_WEBHOOK_URL.trim();

    setIsSubmitting(true);
    setSubmitStageLabel('২-পৃষ্ঠার Word (.docx) ফাইল তৈরি হচ্ছে...');
    try {
      const docxResult = await generateCadetDocx(formData);
      const payload = buildSubmissionPayload(formData, docxResult.docxBase64);

      if (activeWebhook) {
        setSubmitStageLabel('সার্ভারে তথ্য পাঠানো হচ্ছে (Sending to Platoon Drive)...');
        await fetch(activeWebhook, {
          method: 'POST',
          mode: 'no-cors',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: JSON.stringify(payload),
        });
      }

      const formattedTime = new Date().toLocaleString('bn-BD', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      setDocxByteSize(docxResult.byteSize);
      setSubmittedAt(formattedTime);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `সাবমিশনে সমস্যা হয়েছে: ${err.message}`
          : 'সাবমিট সম্পন্ন করা যায়নি। অনুগ্রহ করে ইন্টারনেট সংযোগ ও Webhook URL যাচাই করুন।'
      );
    } finally {
      setSubmitStageLabel(null);
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setFormData(INITIAL_CADET_FORM);
    setErrors({});
    setSubmitError(null);
    setDocxError(null);
    setSubmittedAt(null);
    setDocxByteSize(null);
    setViewMode('form');
  };

  const completion = calculateFormCompletion(formData);
  const activeWebhookConfigured = Boolean(webhookUrl.trim() || APPS_SCRIPT_WEBHOOK_URL.trim());

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 bg-grid-pattern transition-colors duration-200">
      {/* Top Bar Contract: 3 zones separated by gap-8 (hidden on print) */}
      <header className="no-print sticky top-0 z-40 glass-panel border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="font-heading whitespace-nowrap shrink-0 text-lg font-bold tracking-wider uppercase text-red-700 dark:text-red-400 sm:text-xl"
          >
            MU BNCC Platoon
          </a>

          <nav
            aria-label="Form sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#section-personal"
              onClick={() => {
                if (!submittedAt && viewMode === 'preview') setViewMode('form');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-red-700 dark:hover:text-red-400"
            >
              ব্যক্তিগত তথ্য
            </a>
            <a
              href="#section-family"
              onClick={() => {
                if (!submittedAt && viewMode === 'preview') setViewMode('form');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-red-700 dark:hover:text-red-400"
            >
              পারিবারিক তথ্য
            </a>
            <a
              href="#section-medical"
              onClick={() => {
                if (!submittedAt && viewMode === 'preview') setViewMode('form');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-red-700 dark:hover:text-red-400"
            >
              স্বাস্থ্য ও দক্ষতা
            </a>
            <a
              href="#section-documents"
              onClick={() => {
                if (!submittedAt && viewMode === 'preview') setViewMode('form');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-red-700 dark:hover:text-red-400"
            >
              ডকুমেন্ট
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => void handleDownloadDocx()}
              disabled={isGeneratingDocx}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
            >
              {isGeneratingDocx ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span className="whitespace-nowrap shrink-0">
                {isGeneratingDocx ? 'Generating...' : 'Download Word (.docx)'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Institutional Masthead Banner (hidden on print) */}
      <section
        id="top"
        className="no-print border-b border-slate-800 bg-slate-900 text-white dark:border-slate-800/80"
      >
        <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <BnccCrest className="h-14 w-14 shrink-0 sm:h-16 sm:w-16" />
              <div>
                <p className="font-heading text-xs font-bold uppercase tracking-widest text-red-400">
                  7 BNCC Battalion · Mainamati Regiment
                </p>
                <h1 className="font-heading mt-1 text-2xl font-bold tracking-wide text-white sm:text-3xl [text-wrap:balance]">
                  Metropolitan University BNCC Platoon
                </h1>
                <p className="mt-1 text-sm text-slate-300">
                  ক্যাডেট প্রোফাইল ও তথ্য সংগ্রহ পোর্টাল · Cadet Profile &amp; Data Collection Portal
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <span>আবশ্যক তথ্য সম্পন্ন:</span>
              <span className="font-numeric font-semibold text-white">
                {completion.completed} / {completion.total}
              </span>
              {isAdminMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-400">
                    {activeWebhookConfigured ? 'Drive Webhook Active' : 'Local Preview Mode'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Workspace Controls Bar (hidden on print) */}
      {!submittedAt && (
        <div className="no-print glass-panel border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <ol
              aria-label="Registration progress steps"
              className="flex flex-wrap items-center gap-2 sm:gap-3"
            >
              <li>
                <button
                  type="button"
                  onClick={handleBackToForm}
                  disabled={viewMode === 'form' || isSubmitting}
                  aria-current={viewMode === 'form' ? 'step' : undefined}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                    viewMode === 'form'
                      ? 'border-red-700/30 bg-red-50 text-red-800 shadow-xs dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300 cursor-default'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 cursor-pointer dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-numeric text-[11px] font-bold ${
                      viewMode === 'form'
                        ? 'bg-red-700 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {viewMode === 'preview' ? <Check className="h-3 w-3" /> : '1'}
                  </span>
                  <span>ধাপ ১: তথ্য পূরণ করুন (Fill Details)</span>
                </button>
              </li>

              <li
                aria-hidden="true"
                className="hidden h-px w-5 bg-slate-300 sm:inline-block dark:bg-slate-700"
              />

              <li>
                <button
                  type="button"
                  disabled
                  aria-current={viewMode === 'preview' ? 'step' : undefined}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                    viewMode === 'preview'
                      ? 'border-red-700/30 bg-red-50 text-red-800 shadow-xs dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300 cursor-default'
                      : 'border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-500'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-numeric text-[11px] font-bold ${
                      viewMode === 'preview'
                        ? 'bg-red-700 text-white'
                        : 'bg-slate-300 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    2
                  </span>
                  <span>ধাপ ২: প্রিভিউ ও সাবমিট (Preview &amp; Submit)</span>
                </button>
              </li>
            </ol>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleTheme}
                data-testid="theme-toggle"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400" />
                    <span className="whitespace-nowrap">Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-slate-600" />
                    <span className="whitespace-nowrap">Dark Mode</span>
                  </>
                )}
              </button>

              {isAdminMode && (
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                  <span className="whitespace-nowrap">Admin Settings</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 lg:px-8">
        {docxError && (
          <div
            role="alert"
            className="no-print mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {docxError}
          </div>
        )}

        {submittedAt ? (
          <div className="space-y-10">
            <SubmissionSuccess
              formData={formData}
              submittedAt={submittedAt}
              webhookConfigured={activeWebhookConfigured}
              docxByteSize={docxByteSize}
              isGeneratingDocx={isGeneratingDocx}
              onDownloadDocx={() => void handleDownloadDocx()}
              onResetForm={handleResetForm}
            />
            {/* Keep A4 document preview mounted for post-submission review or download */}
            <div className="a4-preview-full">
              <A4DocumentPreview
                formData={formData}
                isGeneratingDocx={isGeneratingDocx}
                onDownloadDocx={() => void handleDownloadDocx()}
              />
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl">
            {/* Step 1: Registration Form View */}
            <div className={`no-print ${viewMode === 'preview' ? 'hidden' : 'block'}`}>
              <CadetForm
                formData={formData}
                errors={errors}
                onFieldChange={handleFieldChange}
                onApplyAiExtraction={handleApplyAiExtraction}
                onProceedToPreview={handleProceedToPreview}
              />
            </div>

            {/* Step 2: Review Notice + Live 2-Page A4 Preview + Sticky Confirm/Submit Action Bar */}
            <div
              aria-hidden={viewMode === 'form'}
              inert={viewMode === 'form'}
              className={
                viewMode === 'preview'
                  ? 'space-y-6 block a4-preview-full'
                  : 'pointer-events-none fixed -left-[10000px] top-0 h-0 w-[860px] overflow-hidden opacity-0 print:static print:h-auto print:w-auto print:overflow-visible print:opacity-100 print:pointer-events-auto a4-preview-full'
              }
            >
              {viewMode === 'preview' && (
                <div
                  role="status"
                  className="no-print flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-950 shadow-xs dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
                  <p className="leading-relaxed font-medium">
                    অনুগ্রহ করে নিচের ২-পৃষ্ঠার ফর্মটি ভালোভাবে যাচাই করুন। সব তথ্য সঠিক থাকলে নিচে &apos;নিশ্চিত ও সাবমিট করুন&apos; বাটনে ক্লিক করুন।
                  </p>
                </div>
              )}

              <A4DocumentPreview
                formData={formData}
                isGeneratingDocx={isGeneratingDocx}
                onDownloadDocx={() => void handleDownloadDocx()}
              />

              {viewMode === 'preview' && (
                <div className="no-print sticky bottom-4 z-30 space-y-3">
                  {submitError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 shadow-sm dark:border-red-900/60 dark:bg-red-950/90 dark:text-red-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="glass-panel flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200 p-4 shadow-lg sm:flex-row sm:items-center dark:border-slate-700 dark:shadow-black/50">
                    <button
                      type="button"
                      onClick={handleBackToForm}
                      disabled={isSubmitting}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0" />
                      <span className="whitespace-nowrap">তথ্য পরিবর্তন করুন (Edit Details)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleConfirmSubmit()}
                      disabled={isSubmitting}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-red-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                          <span>{submitStageLabel || 'সাবমিট হচ্ছে...'}</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4 shrink-0" />
                          <span className="whitespace-nowrap">নিশ্চিত ও সাবমিট করুন (Confirm &amp; Submit)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="no-print mt-12 border-t border-slate-200 bg-white/80 py-5 text-center text-xs text-slate-500 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
        Metropolitan University BNCC Platoon · 7 BNCC Battalion, Mainamati Regiment
      </footer>

      <AdminSettingsModal
        isOpen={isSettingsOpen}
        currentUrl={webhookUrl}
        defaultConstantUrl={APPS_SCRIPT_WEBHOOK_URL}
        onSaveUrl={(nextUrl) => setWebhookUrl(nextUrl)}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}