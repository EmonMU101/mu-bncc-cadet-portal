import { Download, Loader2 } from 'lucide-react';
import type { CadetFormData } from '../types/cadet';
import {
  formatJobHistory,
  formatMedicalHistory,
  splitCadetRank,
  toBanglaDigits,
  toEnglishDigits,
} from '../utils/validation';
import { BnccCrest } from './BnccCrest';

interface A4DocumentPreviewProps {
  formData: CadetFormData;
  isGeneratingDocx: boolean;
  onDownloadDocx: () => void;
  compactMode?: boolean;
}

interface PreviewRow {
  num: string;
  labelBn: string;
  labelEn: string;
  valueBn?: string;
  valueEn?: string;
  singleValue?: string;
  isNumeric?: boolean;
}

export function A4DocumentPreview({
  formData,
  isGeneratingDocx,
  onDownloadDocx,
  compactMode = false,
}: A4DocumentPreviewProps) {
  const trimmedCadetNo = formData.cadetNo.trim();
  const normalizedCadetNo = trimmedCadetNo ? toEnglishDigits(trimmedCadetNo) : '';
  const { rankBn, rankEn } = splitCadetRank(formData.rank);

  const rows: PreviewRow[] = [
    {
      num: '০১',
      labelBn: 'ক্যাডেটের পূর্ণ নাম',
      labelEn: 'Cadet Full Name',
      valueBn: formData.nameBn.trim() || '—',
      valueEn: formData.nameEn.trim() || '—',
    },
    {
      num: '০২',
      labelBn: 'ক্যাডেট নাম্বার',
      labelEn: 'Cadet Number',
      valueBn: trimmedCadetNo ? toBanglaDigits(trimmedCadetNo) : '—',
      valueEn: trimmedCadetNo ? toEnglishDigits(trimmedCadetNo) : undefined,
      isNumeric: true,
    },
    {
      num: '০৩',
      labelBn: 'ক্যাডেটের পদবী',
      labelEn: 'Cadet Rank',
      valueBn: rankBn || '—',
      valueEn: rankEn || undefined,
    },
    {
      num: '০৪',
      labelBn: 'ইমেইল',
      labelEn: 'Email / Gmail',
      singleValue: formData.email.trim() || '—',
    },
    {
      num: '০৫',
      labelBn: 'ক্যাডেটের মোবাইল নম্বর',
      labelEn: 'Mobile Number',
      singleValue: formData.cadetMobile.trim() || '—',
      isNumeric: true,
    },
    {
      num: '০৬',
      labelBn: 'বর্তমান ঠিকানা',
      labelEn: 'Present Address',
      singleValue: formData.presentAddressBn.trim() || '—',
    },
    {
      num: '০৭',
      labelBn: 'স্থায়ী ঠিকানা',
      labelEn: 'Permanent Address',
      singleValue: formData.permanentAddressBn.trim() || '—',
    },
    {
      num: '০৮',
      labelBn: 'এসএসসি রেজিস্ট্রেশন নাম্বার',
      labelEn: 'SSC Registration No.',
      singleValue: formData.sscReg.trim() || '—',
      isNumeric: true,
    },
    {
      num: '০৯',
      labelBn: 'এইচএসসি রেজিস্ট্রেশন নাম্বার',
      labelEn: 'HSC Registration No.',
      singleValue: formData.hscReg.trim() || '—',
      isNumeric: true,
    },
    {
      num: '১০',
      labelBn: 'পিতার নাম',
      labelEn: "Father's Name",
      valueBn: formData.fatherNameBn.trim() || '—',
      valueEn: formData.fatherNameEn.trim() || '—',
    },
    {
      num: '১১',
      labelBn: 'মাতার নাম',
      labelEn: "Mother's Name",
      valueBn: formData.motherNameBn.trim() || '—',
      valueEn: formData.motherNameEn.trim() || '—',
    },
    {
      num: '১২',
      labelBn: 'পিতামাতার মোবাইল নাম্বার',
      labelEn: "Parents' Mobile",
      singleValue: formData.parentsPhone.trim() || '—',
      isNumeric: true,
    },
    {
      num: '১৩',
      labelBn: 'পিতামাতার বার্ষিক আয়',
      labelEn: 'Estimated Annual Income',
      singleValue: formData.annualIncome.trim() || '—',
      isNumeric: true,
    },
    {
      num: '১৪',
      labelBn: 'পিতামাতার কর্মস্থলের ঠিকানা',
      labelEn: "Parents' Workplace Address",
      singleValue: formData.workplaceAddressBn.trim() || '—',
    },
    {
      num: '১৫',
      labelBn: 'ভাই ও বোনের সংখ্যা',
      labelEn: 'Brothers & Sisters',
      singleValue: formData.siblings.trim() || '—',
      isNumeric: true,
    },
    {
      num: '১৬',
      labelBn: 'বিশেষ দক্ষতা বা অর্জন',
      labelEn: 'Special Skills / Achievements',
      singleValue: formData.skillsBn.trim() || '—',
    },
    {
      num: '১৭',
      labelBn: 'চাকরি হতে বহিষ্কৃত/পদত্যাগ',
      labelEn: 'Dismissed / Resigned History',
      singleValue: formatJobHistory(formData),
    },
    {
      num: '১৮',
      labelBn: 'দীর্ঘস্থায়ী রোগের তথ্য',
      labelEn: 'Chronic Diseases / Medical',
      singleValue: formatMedicalHistory(formData),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Preview Toolbar (hidden when printing) */}
      <div className="no-print glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 shadow-sm dark:border-slate-800 dark:shadow-none">
        <div>
          <h2 className="font-heading text-base font-bold tracking-wide text-slate-900 dark:text-white">
            অফিশিয়াল ২-পৃষ্ঠার A4 ডকুমেন্ট প্রিভিউ
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Page 1: Cadet Information Form · Page 2: Birth Certificate / NID Attachment
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadDocx}
          disabled={isGeneratingDocx}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:bg-red-700 dark:hover:bg-red-800"
        >
          {isGeneratingDocx ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span className="whitespace-nowrap">
            {isGeneratingDocx ? 'Generating Word (.docx)...' : 'Download Word (.docx)'}
          </span>
        </button>
      </div>

      {/* NOTE: All colors inside a4-page-1 and a4-page-2 use explicit HEX values so html2canvas captures cleanly without Tailwind v4 oklch() parse errors */}
      <div
        className={`print-only-container space-y-6 ${
          compactMode ? 'overflow-x-auto pb-2' : 'overflow-x-auto pb-2'
        }`}
        data-testid="a4-preview-container"
      >
        {/* PAGE 1: Official Cadet Information Form */}
        <div className="a4-sheet-wrapper flex justify-center">
          <article
            aria-label="A4 Page 1: Cadet Information Form"
            data-testid="a4-page-1"
            className="a4-sheet a4-page-break shrink-0 flex flex-col justify-between bg-[#FFFFFF] p-7 text-[#0F172A]"
          >
            <div>
              {/* Top Official Header + Top-Right Passport Photo */}
              <div className="flex items-start justify-between gap-6 border-b-2 border-[#8B1E24] pb-3">
                <div className="flex items-start gap-3.5 pt-0.5">
                  <BnccCrest className="h-14 w-14 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8B1E24]">
                      7 BNCC Battalion · Mainamati Regiment
                    </p>
                    <h3 className="mt-0.5 text-[20px] font-bold leading-snug text-[#1E293B]">
                      Metropolitan University BNCC Platoon
                    </h3>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#334155]">
                      Cadet Information Form · ক্যাডেট তথ্য ফরম
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Official Platoon Record · Sylhet, Bangladesh
                    </p>
                  </div>
                </div>

                {/* Top-right Cadet Passport Photo (explicit proportional sizing for crisp html2canvas capture) */}
                <div className="shrink-0">
                  <div className="relative flex h-[132px] w-[104px] items-center justify-center overflow-hidden border border-[#94A3B8] bg-[#F8FAFC]">
                    {formData.cadetPhoto ? (() => {
                      const boxW = 104;
                      const boxH = 132;
                      const natW = formData.cadetPhoto.width || boxW;
                      const natH = formData.cadetPhoto.height || boxH;
                      const scale = Math.max(boxW / natW, boxH / natH);
                      const imgW = Math.round(natW * scale);
                      const imgH = Math.round(natH * scale);
                      return (
                        <img
                          src={formData.cadetPhoto.dataUrl}
                          alt="Cadet Passport Photo"
                          width={imgW}
                          height={imgH}
                          className="max-w-none shrink-0"
                          style={{ width: `${imgW}px`, height: `${imgH}px` }}
                        />
                      );
                    })() : (
                      <div className="px-2 text-center text-[10px] leading-tight text-[#94A3B8]">
                        <p className="font-semibold">Passport Photo</p>
                        <p className="mt-1">পাসপোর্ট ছবি</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Formal 18-Row Bilingual Data Table */}
              <div className="mt-3">
                <table className="w-full border-collapse border border-[#CBD5E1] text-left text-[11px]">
                  <thead>
                    <tr className="bg-[#1E293B] text-[#FFFFFF]">
                      <th className="w-11 border border-[#CBD5E1] px-2 py-1.5 text-center font-semibold">
                        নং
                      </th>
                      <th className="w-[34%] border border-[#CBD5E1] px-2.5 py-1.5 font-semibold">
                        তথ্যের বিবরণ
                      </th>
                      <th className="border border-[#CBD5E1] px-2.5 py-1.5 font-semibold">
                        প্রদত্ত তথ্য
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => (
                      <tr
                        key={row.num}
                        className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-[#FFFFFF]'}
                      >
                        <td className="border border-[#CBD5E1] px-2 py-[3.5px] text-center text-[12px] font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                          {row.num}
                        </td>
                        <td className="border border-[#CBD5E1] px-2.5 py-[3.5px] align-top">
                          <span className="font-semibold leading-tight text-[#1E293B]">
                            {row.labelBn}
                          </span>
                          <span className="block text-[9.5px] leading-tight text-[#64748B]">
                            {row.labelEn}
                          </span>
                        </td>
                        <td className="border border-[#CBD5E1] px-2.5 py-[3.5px] align-top text-[#0F172A] whitespace-pre-wrap break-words">
                          {row.singleValue !== undefined ? (
                            <span
                              className={
                                row.isNumeric
                                  ? 'font-numeric text-[12px] text-[#0F172A]'
                                  : 'font-medium text-[#0F172A]'
                              }
                            >
                              {row.singleValue}
                            </span>
                          ) : (
                            <div className="space-y-0.5">
                              <div
                                className={
                                  row.isNumeric
                                    ? 'font-numeric text-[12px] leading-snug text-[#0F172A]'
                                    : 'font-medium leading-snug text-[#0F172A]'
                                }
                              >
                                {row.valueBn}
                              </div>
                              {row.valueEn && (
                                <div
                                  className={
                                    row.isNumeric
                                      ? 'font-numeric text-[11px] leading-snug text-[#334155]'
                                      : 'text-[10.5px] leading-snug text-[#334155]'
                                  }
                                >
                                  {row.valueEn}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Page 1 Footer */}
            <div className="mt-3 flex items-center justify-center border-t border-[#E2E8F0] pt-2.5">
              <div className="font-numeric text-center text-[10px] text-[#94A3B8]">
                Page 1 of 2
              </div>
            </div>
          </article>
        </div>

        {/* PAGE 2: Attachment — Birth Certificate / NID Photocopy */}
        <div className="a4-sheet-wrapper flex justify-center">
          <article
            aria-label="A4 Page 2: Birth Certificate or NID Attachment"
            data-testid="a4-page-2"
            className="a4-sheet shrink-0 flex flex-col justify-between bg-[#FFFFFF] p-8 text-[#0F172A]"
          >
            <div>
              {/* Page 2 Header */}
              <div className="flex items-center justify-between border-b-2 border-[#8B1E24] pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8B1E24]">
                    Metropolitan University BNCC Platoon · 7 BNCC Battalion
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-[#1E293B]">
                    সংযুক্তি: জন্মনিবন্ধন / জাতীয় পরিচয়পত্রের কপি
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Attachment: Copy of Birth Certificate / National Identity Card (NID)
                  </p>
                </div>
                <div className="text-right text-xs text-[#475569]">
                  <p className="font-semibold text-[#1E293B]">
                    {formData.nameEn.trim() || formData.nameBn.trim() || 'Cadet Name'}
                  </p>
                  {rankBn && (
                    <p className="text-[11px] text-[#475569]">
                      {rankEn ? `${rankBn} · ${rankEn}` : rankBn}
                    </p>
                  )}
                  <p className="font-numeric text-[#64748B]">
                    {normalizedCadetNo || 'Cadet No.'}
                  </p>
                </div>
              </div>

              {/* Centered Scaled Document Image Frame */}
              <div className="mt-8 flex min-h-[760px] items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6">
                {formData.nidPhoto ? (() => {
                  const maxW = 680;
                  const maxH = 710;
                  const natW = formData.nidPhoto.width || maxW;
                  const natH = formData.nidPhoto.height || maxH;
                  const scale = Math.min(maxW / natW, maxH / natH);
                  const imgW = Math.round(natW * scale);
                  const imgH = Math.round(natH * scale);
                  return (
                    <img
                      src={formData.nidPhoto.dataUrl}
                      alt="Birth Certificate or NID Photocopy"
                      width={imgW}
                      height={imgH}
                      className="shrink-0"
                      style={{ width: `${imgW}px`, height: `${imgH}px` }}
                    />
                  );
                })() : (
                  <div className="text-center text-sm text-[#94A3B8]">
                    <p className="font-semibold text-[#64748B]">
                      এখানে জন্মনিবন্ধন অথবা এনআইডি-এর ছবি প্রদর্শিত হবে
                    </p>
                    <p className="mt-1 text-xs">
                      Upload Birth Certificate or NID image in Section 04 to preview Page 2
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-[10px] text-[#94A3B8]">
              <span>Metropolitan University BNCC Platoon · Cadet Profile Record</span>
              <span className="font-numeric">Page 2 of 2</span>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
