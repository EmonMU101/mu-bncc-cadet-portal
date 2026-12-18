import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileImage,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  UserSquare2,
} from 'lucide-react';
import type {
  CadetFormData,
  CompressedImageAsset,
  ExtractedDocumentData,
  ValidationErrors,
} from '../types/cadet';
import { CADET_RANK_OPTIONS, CHRONIC_DISEASE_OPTIONS } from '../utils/validation';
import { compressImageToBase64 } from '../utils/imageCompression';
import { extractDocumentWithGemini } from '../utils/geminiExtraction';

interface CadetFormProps {
  formData: CadetFormData;
  errors: ValidationErrors;
  onFieldChange: <K extends keyof CadetFormData>(field: K, value: CadetFormData[K]) => void;
  onApplyAiExtraction: (extracted: ExtractedDocumentData) => void;
  onProceedToPreview: (e: React.FormEvent) => void;
}

export function CadetForm({
  formData,
  errors,
  onFieldChange,
  onApplyAiExtraction,
  onProceedToPreview,
}: CadetFormProps) {
  const cadetPhotoInputRef = useRef<HTMLInputElement>(null);
  const nidPhotoInputRef = useRef<HTMLInputElement>(null);

  const [photoCompressionBusy, setPhotoCompressionBusy] = useState(false);
  const [nidCompressionBusy, setNidCompressionBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [isExtractingAi, setIsExtractingAi] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleImageUpload = async (
    file: File | undefined,
    targetField: 'cadetPhoto' | 'nidPhoto',
    maxDimension: number
  ) => {
    if (!file) return;
    setUploadError(null);
    if (targetField === 'nidPhoto') {
      setAiStatusMessage(null);
    }

    const setBusy = targetField === 'cadetPhoto' ? setPhotoCompressionBusy : setNidCompressionBusy;
    setBusy(true);
    try {
      const compressed: CompressedImageAsset = await compressImageToBase64(file, maxDimension);
      onFieldChange(targetField, compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'ছবি প্রক্রিয়াকরণে ত্রুটি হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDisease = (labelBn: string) => {
    const exists = formData.chronicDiseases.includes(labelBn);
    const updated = exists
      ? formData.chronicDiseases.filter((item) => item !== labelBn)
      : [...formData.chronicDiseases, labelBn];
    onFieldChange('chronicDiseases', updated);
    if (updated.length > 0 && formData.noChronicDisease) {
      onFieldChange('noChronicDisease', false);
    }
  };

  const handleToggleNoDisease = (checked: boolean) => {
    onFieldChange('noChronicDisease', checked);
    if (checked) {
      onFieldChange('chronicDiseases', []);
      onFieldChange('otherChronicDisease', '');
    }
  };

  const handleAiAutoFill = async () => {
    if (!formData.nidPhoto) {
      setAiStatusMessage({
        type: 'error',
        text: 'প্রথমে জন্মনিবন্ধন বা এনআইডি-এর ছবি আপলোড করুন।',
      });
      return;
    }

    setIsExtractingAi(true);
    setAiStatusMessage(null);

    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
      const result = await extractDocumentWithGemini(
        formData.nidPhoto.base64,
        formData.nidPhoto.mimeType,
        apiKey
      );

      const detectedFields: string[] = [];
      if (result.nameBn || result.nameEn) detectedFields.push('নাম (বাংলা ও ইংরেজি)');
      if (result.fatherNameBn || result.fatherNameEn) detectedFields.push('পিতার নাম');
      if (result.motherNameBn || result.motherNameEn) detectedFields.push('মাতার নাম');
      if (result.presentAddressBn) detectedFields.push('বর্তমান ঠিকানা');
      if (result.permanentAddressBn) detectedFields.push('স্থায়ী ঠিকানা');

      if (detectedFields.length === 0) {
        setAiStatusMessage({
          type: 'error',
          text: 'ছবি থেকে কোনো স্পষ্ট তথ্য পাওয়া যায়নি। আরও পরিষ্কার ছবি দিন অথবা হাতে পূরণ করুন।',
        });
        return;
      }

      onApplyAiExtraction(result);
      setAiStatusMessage({
        type: 'success',
        text: `AI থেকে বাংলা ও ইংরেজিতে শনাক্তকৃত তথ্য পূরণ করা হয়েছে: ${detectedFields.join(', ')}। অনুগ্রহ করে যাচাই করে নিন।`,
      });
    } catch (err) {
      setAiStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'AI অটো-ফিল সম্পন্ন করা যায়নি।',
      });
    } finally {
      setIsExtractingAi(false);
    }
  };

  const inputBaseClass =
    'w-full rounded-lg border bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[15px] leading-snug text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-700 dark:focus:border-red-500';

  const numericInputClass = `${inputBaseClass} font-numeric`;

  const getFieldBorderClass = (field: keyof CadetFormData) =>
    errors[field]
      ? 'border-red-600 bg-red-50/40 dark:border-red-500 dark:bg-red-950/20'
      : 'border-slate-300 dark:border-slate-700';

  return (
    <form onSubmit={onProceedToPreview} noValidate className="space-y-8">
      {/* Section 1: Personal & Cadet Info */}
      <section
        id="section-personal"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors sm:p-7 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
      >
        <div className="mb-6 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2 className="font-heading text-xl font-bold tracking-wide text-slate-900 dark:text-white">
            ব্যক্তিগত ও ক্যাডেট তথ্য{' '}
            <span className="font-sans text-sm font-medium text-slate-500 dark:text-slate-400">
              (Personal &amp; Cadet Info)
            </span>
          </h2>
        </div>

        <div className="space-y-5">
          {/* 1. Cadet Number (Monospace) + 2. Cadet Rank */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <label htmlFor="cadetNo" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                ১. ক্যাডেট নাম্বার <span className="font-normal text-slate-500 dark:text-slate-400">(Cadet Number)</span>{' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="cadetNo"
                name="cadetNo"
                type="text"
                required
                value={formData.cadetNo}
                onChange={(e) => onFieldChange('cadetNo', e.target.value)}
                placeholder="২৫০৭১৭৬২"
                className={`${numericInputClass} ${getFieldBorderClass('cadetNo')}`}
                aria-invalid={Boolean(errors.cadetNo)}
              />
              {errors.cadetNo && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.cadetNo}</p>
              )}
            </div>

            <div className="flex flex-col">
              <label htmlFor="rank" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                ২. ক্যাডেটের পদবী <span className="font-normal text-slate-500 dark:text-slate-400">(Cadet Rank)</span>{' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <select
                id="rank"
                name="rank"
                required
                value={formData.rank}
                onChange={(e) => onFieldChange('rank', e.target.value)}
                className={`${inputBaseClass} ${getFieldBorderClass('rank')}`}
                aria-invalid={Boolean(errors.rank)}
              >
                <option value="">পদবী নির্বাচন করুন (Select Cadet Rank)</option>
                {CADET_RANK_OPTIONS.map((rankOption) => (
                  <option key={rankOption} value={rankOption}>
                    {rankOption}
                  </option>
                ))}
              </select>
              {errors.rank && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.rank}</p>
              )}
            </div>
          </div>

          {/* 3. Full Name (Bn + En) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <label htmlFor="nameBn" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                ৩. ক্যাডেটের পূর্ণ নাম (বাংলায়){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="nameBn"
                name="nameBn"
                type="text"
                required
                value={formData.nameBn}
                onChange={(e) => onFieldChange('nameBn', e.target.value)}
                placeholder="রাহাদ আহমেদ ইমন"
                className={`${inputBaseClass} ${getFieldBorderClass('nameBn')}`}
                aria-invalid={Boolean(errors.nameBn)}
              />
              {errors.nameBn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.nameBn}</p>
              )}
            </div>

            <div className="flex flex-col">
              <label htmlFor="nameEn" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                Cadet Full Name (in English){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="nameEn"
                name="nameEn"
                type="text"
                required
                value={formData.nameEn}
                onChange={(e) => onFieldChange('nameEn', e.target.value)}
                placeholder="Use Capital Letters"
                className={`${inputBaseClass} ${getFieldBorderClass('nameEn')}`}
                aria-invalid={Boolean(errors.nameEn)}
              />
              {errors.nameEn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.nameEn}</p>
              )}
            </div>
          </div>

          {/* 4. Nickname (Bn + En) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <label
                htmlFor="nicknameBn"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                ৪. ডাকনাম (বাংলায়){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="nicknameBn"
                name="nicknameBn"
                type="text"
                required
                value={formData.nicknameBn}
                onChange={(e) => onFieldChange('nicknameBn', e.target.value)}
                placeholder="ইমন"
                className={`${inputBaseClass} ${getFieldBorderClass('nicknameBn')}`}
                aria-invalid={Boolean(errors.nicknameBn)}
              />
              {errors.nicknameBn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.nicknameBn}</p>
              )}
            </div>

            <div className="flex flex-col">
              <label
                htmlFor="nicknameEn"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                Nickname (in English){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="nicknameEn"
                name="nicknameEn"
                type="text"
                required
                value={formData.nicknameEn}
                onChange={(e) => onFieldChange('nicknameEn', e.target.value)}
                placeholder="Use Capital Letters"
                className={`${inputBaseClass} ${getFieldBorderClass('nicknameEn')}`}
                aria-invalid={Boolean(errors.nicknameEn)}
              />
              {errors.nicknameEn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.nicknameEn}</p>
              )}
            </div>
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
              ৫. ইমেইল <span className="font-normal text-slate-500 dark:text-slate-400">(Email / Gmail)</span>{' '}
              <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              value={formData.email}
              onChange={(e) => onFieldChange('email', e.target.value)}
              placeholder="cadet@gmail.com"
              className={`${inputBaseClass} ${getFieldBorderClass('email')}`}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && (
              <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.email}</p>
            )}
          </div>

          {/* Present Address (Single full-width field) */}
          <div>
            <label
              htmlFor="presentAddressBn"
              className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              ৬. বর্তমান ঠিকানা{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (Present Address)
              </span>{' '}
              <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
            </label>
            <textarea
              id="presentAddressBn"
              name="presentAddressBn"
              rows={2}
              required
              value={formData.presentAddressBn}
              onChange={(e) => onFieldChange('presentAddressBn', e.target.value)}
              placeholder="বাসা/হোল্ডিং, রোড, এলাকা, থানা, জেলা (বাংলা বা ইংরেজিতে লিখুন)"
              className={`${inputBaseClass} ${getFieldBorderClass('presentAddressBn')}`}
              aria-invalid={Boolean(errors.presentAddressBn)}
            />
            {errors.presentAddressBn && (
              <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                {errors.presentAddressBn}
              </p>
            )}
          </div>

          {/* Same as Present Address checkbox */}
          <div className="pt-1">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800">
              <input
                id="sameAsPresentAddress"
                name="sameAsPresentAddress"
                type="checkbox"
                checked={formData.sameAsPresentAddress}
                onChange={(e) => onFieldChange('sameAsPresentAddress', e.target.checked)}
                className="h-4 w-4 rounded accent-red-700"
              />
              <span>বর্তমান ঠিকানা ও স্থায়ী ঠিকানা একই (Same as Present Address)</span>
            </label>
          </div>

          {/* Permanent Address (Single full-width field) */}
          <div>
            <label
              htmlFor="permanentAddressBn"
              className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              ৭. স্থায়ী ঠিকানা{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (Permanent Address)
              </span>{' '}
              <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
            </label>
            <textarea
              id="permanentAddressBn"
              name="permanentAddressBn"
              rows={2}
              required
              value={formData.permanentAddressBn}
              onChange={(e) => onFieldChange('permanentAddressBn', e.target.value)}
              placeholder="গ্রাম/বাসা, ডাকঘর, উপজেলা/থানা, জেলা (বাংলা বা ইংরেজিতে লিখুন)"
              className={`${inputBaseClass} ${getFieldBorderClass('permanentAddressBn')}`}
              aria-invalid={Boolean(errors.permanentAddressBn)}
            />
            {errors.permanentAddressBn && (
              <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                {errors.permanentAddressBn}
              </p>
            )}
          </div>

          {/* SSC + HSC Registration Numbers (Monospace) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <label htmlFor="sscReg" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                ৮. এসএসসি রেজিস্ট্রেশন নাম্বার{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">(SSC Reg. No.)</span>{' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="sscReg"
                name="sscReg"
                type="text"
                inputMode="numeric"
                required
                value={formData.sscReg}
                onChange={(e) => onFieldChange('sscReg', e.target.value)}
                placeholder="১২৩৪৫৬৭৮৯"
                className={`${numericInputClass} ${getFieldBorderClass('sscReg')}`}
                aria-invalid={Boolean(errors.sscReg)}
              />
              {errors.sscReg && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.sscReg}</p>
              )}
            </div>

            <div className="flex flex-col">
              <label htmlFor="hscReg" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                ৯. এইচএসসি রেজিস্ট্রেশন নাম্বার{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">(HSC Reg. No.)</span>{' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="hscReg"
                name="hscReg"
                type="text"
                inputMode="numeric"
                required
                value={formData.hscReg}
                onChange={(e) => onFieldChange('hscReg', e.target.value)}
                placeholder="১২৩৪৫৬৭৮৯"
                className={`${numericInputClass} ${getFieldBorderClass('hscReg')}`}
                aria-invalid={Boolean(errors.hscReg)}
              />
              {errors.hscReg && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.hscReg}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Family Information */}
      <section
        id="section-family"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors sm:p-7 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
      >
        <div className="mb-6 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2 className="font-heading text-xl font-bold tracking-wide text-slate-900 dark:text-white">
            পারিবারিক তথ্য{' '}
            <span className="font-sans text-sm font-medium text-slate-500 dark:text-slate-400">
              (Family Information)
            </span>
          </h2>
        </div>

        <div className="space-y-5">
          {/* Father's Name (Bn + En) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <label
                htmlFor="fatherNameBn"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                ১০. পিতার নাম (বাংলায়){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="fatherNameBn"
                name="fatherNameBn"
                type="text"
                required
                value={formData.fatherNameBn}
                onChange={(e) => onFieldChange('fatherNameBn', e.target.value)}
                placeholder="বাংলায় বাবার নাম"
                className={`${inputBaseClass} ${getFieldBorderClass('fatherNameBn')}`}
                aria-invalid={Boolean(errors.fatherNameBn)}
              />
              {errors.fatherNameBn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.fatherNameBn}</p>
              )}
            </div>

            <div className="flex flex-col">
              <label
                htmlFor="fatherNameEn"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                Father&apos;s Name (in English){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="fatherNameEn"
                name="fatherNameEn"
                type="text"
                required
                value={formData.fatherNameEn}
                onChange={(e) => onFieldChange('fatherNameEn', e.target.value)}
                placeholder="Use Capital Letters"
                className={`${inputBaseClass} ${getFieldBorderClass('fatherNameEn')}`}
                aria-invalid={Boolean(errors.fatherNameEn)}
              />
              {errors.fatherNameEn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.fatherNameEn}</p>
              )}
            </div>
          </div>

          {/* Mother's Name (Bn + En) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <label
                htmlFor="motherNameBn"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                ১১. মাতার নাম (বাংলায়){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="motherNameBn"
                name="motherNameBn"
                type="text"
                required
                value={formData.motherNameBn}
                onChange={(e) => onFieldChange('motherNameBn', e.target.value)}
                placeholder="বাংলায় মায়ের নাম লিখুন"
                className={`${inputBaseClass} ${getFieldBorderClass('motherNameBn')}`}
                aria-invalid={Boolean(errors.motherNameBn)}
              />
              {errors.motherNameBn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.motherNameBn}</p>
              )}
            </div>

            <div className="flex flex-col">
              <label
                htmlFor="motherNameEn"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                Mother&apos;s Name (in English){' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="motherNameEn"
                name="motherNameEn"
                type="text"
                required
                value={formData.motherNameEn}
                onChange={(e) => onFieldChange('motherNameEn', e.target.value)}
                placeholder="Use Capital Letters"
                className={`${inputBaseClass} ${getFieldBorderClass('motherNameEn')}`}
                aria-invalid={Boolean(errors.motherNameEn)}
              />
              {errors.motherNameEn && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.motherNameEn}</p>
              )}
            </div>
          </div>

          {/* Parents Phone + Annual Income (Monospace) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <label
                htmlFor="parentsPhone"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                ১২. পিতামাতার মোবাইল নাম্বার{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">(Parents&apos; Mobile)</span>{' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <input
                id="parentsPhone"
                name="parentsPhone"
                type="tel"
                inputMode="tel"
                required
                value={formData.parentsPhone}
                onChange={(e) => onFieldChange('parentsPhone', e.target.value)}
                placeholder="০১৮২৬০৯০৯২৮"
                className={`${numericInputClass} ${getFieldBorderClass('parentsPhone')}`}
                aria-invalid={Boolean(errors.parentsPhone)}
              />
              {errors.parentsPhone && (
                <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">{errors.parentsPhone}</p>
              )}
            </div>

            <div className="flex flex-col">
              <label
                htmlFor="annualIncome"
                className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                ১৩. পিতামাতার বার্ষিক আনুমানিক আয়{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">(Annual Income)</span>
              </label>
              <input
                id="annualIncome"
                name="annualIncome"
                type="text"
                inputMode="numeric"
                value={formData.annualIncome}
                onChange={(e) => onFieldChange('annualIncome', e.target.value)}
                placeholder="৩০০০০ টাকা"
                className={`${numericInputClass} border-slate-300 dark:border-slate-700`}
              />
            </div>
          </div>

          {/* Workplace Address (Single full-width field, Bn or En) */}
          <div>
            <label
              htmlFor="workplaceAddressBn"
              className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              ১৪. পিতামাতার কর্মস্থলের বিস্তারিত ঠিকানা{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (Parents&apos; Workplace Detailed Address)
              </span>
            </label>
            <textarea
              id="workplaceAddressBn"
              name="workplaceAddressBn"
              rows={2}
              value={formData.workplaceAddressBn}
              onChange={(e) => onFieldChange('workplaceAddressBn', e.target.value)}
              placeholder="প্রতিষ্ঠানের নাম, পদবি ও সম্পূর্ণ ঠিকানা (বাংলায় লিখুন)"
              className={`${inputBaseClass} border-slate-300 dark:border-slate-700`}
            />
          </div>

          {/* Siblings count (Monospace) */}
          <div className="sm:max-w-xs">
            <label
              htmlFor="siblings"
              className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              ১৫. ভাই ও বোনের সংখ্যা{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">(Brothers &amp; Sisters)</span>
            </label>
            <input
              id="siblings"
              name="siblings"
              type="text"
              value={formData.siblings}
              onChange={(e) => onFieldChange('siblings', e.target.value)}
              placeholder="০২ (১ ভাই, ১ বোন)"
              className={`${numericInputClass} border-slate-300 dark:border-slate-700`}
            />
          </div>
        </div>
      </section>

      {/* Section 3: Skills, Employment & Medical */}
      <section
        id="section-medical"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors sm:p-7 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
      >
        <div className="mb-6 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2 className="font-heading text-xl font-bold tracking-wide text-slate-900 dark:text-white">
            দক্ষতা, চাকরি ও স্বাস্থ্যগত তথ্য{' '}
            <span className="font-sans text-sm font-medium text-slate-500 dark:text-slate-400">
              (Skills, Employment &amp; Medical)
            </span>
          </h2>
        </div>

        <div className="space-y-6">
          {/* Special Skills (Single full-width field, Bn or En) */}
          <div>
            <label
              htmlFor="skillsBn"
              className="mb-1 block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              ১৬. বিশেষ দক্ষতা বা অর্জন{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (Special Skills / Achievements)
              </span>
            </label>
            <p className="mb-1.5 text-xs text-slate-500 dark:text-slate-400">
              খেলাধুলা, বিতর্ক, আইটি, সংগীত বা অন্যান্য — বাংলায় লিখুন
            </p>
            <textarea
              id="skillsBn"
              name="skillsBn"
              rows={2}
              value={formData.skillsBn}
              onChange={(e) => onFieldChange('skillsBn', e.target.value)}
              placeholder="খেলাধুলা, বিতর্ক, আইটি, সংগীত বা অন্যান্য — বাংলায় লিখুন"
              className={`${inputBaseClass} border-slate-300 dark:border-slate-700`}
            />
          </div>

          <fieldset className="border-t border-slate-200/80 pt-5 dark:border-slate-800">
            <legend className="mb-2.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
              ১৭. কোনো সরকারি/বেসরকারি চাকরি হতে বহিষ্কৃত, পদত্যাগ বা বরখাস্ত হয়েছেন কিনা?{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                (Dismissed / Resigned / Terminated from any govt or private job?)
              </span>
            </legend>
            <div className="flex flex-wrap gap-4">
              {(['না', 'হ্যাঁ'] as const).map((option) => {
                const isSelected = formData.jobHistoryStatus === option;
                return (
                  <label
                    key={option}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                      isSelected
                        ? 'border-red-700 bg-red-50/70 text-red-700 dark:border-red-500 dark:bg-red-950/30 dark:text-red-300'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <input
                      type="radio"
                      name="jobHistoryStatus"
                      value={option}
                      checked={isSelected}
                      onChange={() => {
                        onFieldChange('jobHistoryStatus', option);
                        if (option === 'না') {
                          onFieldChange('jobHistoryDetails', '');
                        }
                      }}
                      className="h-4 w-4 accent-red-700"
                    />
                    <span>{option === 'না' ? 'না (No)' : 'হ্যাঁ (Yes)'}</span>
                  </label>
                );
              })}
            </div>

            {formData.jobHistoryStatus === 'হ্যাঁ' && (
              <div className="mt-3">
                <label
                  htmlFor="jobHistoryDetails"
                  className="mb-1.5 block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  বিস্তারিত কারণ ও প্রতিষ্ঠানের নাম উল্লেখ করুন{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    (Please specify details)
                  </span>{' '}
                  <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
                </label>
                <textarea
                  id="jobHistoryDetails"
                  name="jobHistoryDetails"
                  rows={2}
                  value={formData.jobHistoryDetails}
                  onChange={(e) => onFieldChange('jobHistoryDetails', e.target.value)}
                  placeholder="প্রতিষ্ঠান, পদবি, সাল এবং কারণ লিখুন"
                  className={`${inputBaseClass} ${getFieldBorderClass('jobHistoryDetails')}`}
                  aria-invalid={Boolean(errors.jobHistoryDetails)}
                />
                {errors.jobHistoryDetails && (
                  <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                    {errors.jobHistoryDetails}
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <fieldset className="border-t border-slate-200/80 pt-5 dark:border-slate-800">
            <legend className="mb-2.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
              ১৮. দীর্ঘস্থায়ী কোনো রোগ আছে কিনা — হাঁপানি, ডায়াবেটিস, হৃদরোগ, উচ্চ রক্তচাপ, মৃগী রোগ ইত্যাদি{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">(Chronic Diseases)</span>
            </legend>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {CHRONIC_DISEASE_OPTIONS.map((disease) => {
                const checked = formData.chronicDiseases.includes(disease.labelBn);
                return (
                  <label
                    key={disease.id}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2 text-sm transition-colors ${
                      checked
                        ? 'border-red-700 bg-red-50/70 font-medium text-red-700 dark:border-red-500 dark:bg-red-950/30 dark:text-red-300'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleDisease(disease.labelBn)}
                      className="h-4 w-4 accent-red-700"
                    />
                    <span>
                      {disease.labelBn}{' '}
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        ({disease.labelEn})
                      </span>
                    </span>
                  </label>
                );
              })}

              <label
                className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2 text-sm transition-colors ${
                  formData.noChronicDisease
                    ? 'border-slate-800 bg-slate-100 font-semibold text-slate-900 dark:border-slate-400 dark:bg-slate-800 dark:text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.noChronicDisease}
                  onChange={(e) => handleToggleNoDisease(e.target.checked)}
                  className="h-4 w-4 accent-slate-800 dark:accent-slate-200"
                />
                <span>
                  কোনো রোগ নেই{' '}
                  <span className="text-xs text-slate-500 dark:text-slate-400">(None)</span>
                </span>
              </label>
            </div>

            <div className="mt-3">
              <label
                htmlFor="otherChronicDisease"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                অন্যান্য দীর্ঘস্থায়ী রোগ থাকলে লিখুন{' '}
                <span className="text-slate-400 dark:text-slate-500">
                  (Other chronic disease, if any)
                </span>
              </label>
              <input
                id="otherChronicDisease"
                name="otherChronicDisease"
                type="text"
                disabled={formData.noChronicDisease}
                value={formData.otherChronicDisease}
                onChange={(e) => onFieldChange('otherChronicDisease', e.target.value)}
                placeholder="অন্যান্য রোগের নাম (যদি থাকে)"
                className={`${inputBaseClass} border-slate-300 dark:border-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:disabled:bg-slate-900/40 dark:disabled:text-slate-600`}
              />
            </div>
          </fieldset>
        </div>
      </section>

      {/* Section 4: Photo & Document Uploads */}
      <section
        id="section-documents"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors sm:p-7 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
      >
        <div className="mb-6 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2 className="font-heading text-xl font-bold tracking-wide text-slate-900 dark:text-white">
            ডকুমেন্ট ও ছবি আপলোড{' '}
            <span className="font-sans text-sm font-medium text-slate-500 dark:text-slate-400">
              (Photo &amp; Document Uploads)
            </span>
          </h2>
        </div>

        {uploadError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Cadet Passport Photo */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <label
                htmlFor="cadetPhotoUpload"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                ১৯. ক্যাডেটের পাসপোর্ট সাইজ ছবি{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  (Cadet Passport Photo)
                </span>{' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                JPG বা PNG ফরম্যাট · ২-পৃষ্ঠার Word (.docx) ফাইলে সংযুক্ত হবে
              </p>

              <input
                ref={cadetPhotoInputRef}
                id="cadetPhotoUpload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleImageUpload(file, 'cadetPhoto', 800);
                  e.target.value = '';
                }}
                className="sr-only"
              />

              <div className="mt-4 flex flex-wrap items-center gap-3.5">
                <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
                  {formData.cadetPhoto ? (
                    <img
                      src={formData.cadetPhoto.dataUrl}
                      alt="Cadet passport preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserSquare2
                      className="h-8 w-8 text-slate-300 dark:text-slate-600"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="flex flex-col items-start gap-2">
                  <button
                    type="button"
                    onClick={() => cadetPhotoInputRef.current?.click()}
                    disabled={photoCompressionBusy}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    {photoCompressionBusy ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 shrink-0" />
                    )}
                    <span className="whitespace-nowrap">
                      {formData.cadetPhoto ? 'ছবি পরিবর্তন করুন' : 'ছবি আপলোড করুন'}
                    </span>
                  </button>

                  {formData.cadetPhoto && (
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-numeric text-[11px]">
                        {formData.cadetPhoto.width}×{formData.cadetPhoto.height}px
                      </span>
                      <button
                        type="button"
                        onClick={() => onFieldChange('cadetPhoto', null)}
                        className="inline-flex items-center gap-1 font-medium text-red-700 hover:underline dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {errors.cadetPhoto && (
              <p className="mt-3 text-xs font-medium text-red-700 dark:text-red-400">
                {errors.cadetPhoto}
              </p>
            )}
          </div>

          {/* Birth Certificate / NID Photocopy + Gemini AI Auto-Fill */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <label
                htmlFor="nidPhotoUpload"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                ২০. জন্মনিবন্ধন অথবা এনআইডি-এর ছবি{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  (Birth Certificate / NID)
                </span>{' '}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">*</span>
              </label>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                JPG বা PNG ফরম্যাট · Word (.docx)-এর ২য় পৃষ্ঠায় সংযুক্ত হবে
              </p>

              <input
                ref={nidPhotoInputRef}
                id="nidPhotoUpload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleImageUpload(file, 'nidPhoto', 1200);
                  e.target.value = '';
                }}
                className="sr-only"
              />

              <div className="mt-4 flex flex-wrap items-center gap-3.5">
                <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
                  {formData.nidPhoto ? (
                    <img
                      src={formData.nidPhoto.dataUrl}
                      alt="Birth certificate or NID preview"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <FileImage
                      className="h-7 w-7 text-slate-300 dark:text-slate-600"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="flex flex-col items-start gap-2">
                  <button
                    type="button"
                    onClick={() => nidPhotoInputRef.current?.click()}
                    disabled={nidCompressionBusy}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    {nidCompressionBusy ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 shrink-0" />
                    )}
                    <span className="whitespace-nowrap">
                      {formData.nidPhoto ? 'ডকুমেন্ট পরিবর্তন করুন' : 'ডকুমেন্ট আপলোড করুন'}
                    </span>
                  </button>

                  {formData.nidPhoto && (
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-numeric text-[11px]">
                        {formData.nidPhoto.width}×{formData.nidPhoto.height}px
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onFieldChange('nidPhoto', null);
                          setAiStatusMessage(null);
                        }}
                        className="inline-flex items-center gap-1 font-medium text-red-700 hover:underline dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Subtle Smart AI Auto-Fill button */}
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => void handleAiAutoFill()}
                  disabled={isExtractingAi || !formData.nidPhoto}
                  title={
                    formData.nidPhoto
                      ? 'আপলোডকৃত ডকুমেন্ট থেকে বাংলা ও ইংরেজিতে নাম, পিতার নাম, মাতার নাম ও ঠিকানা অটো-ফিল করুন'
                      : 'প্রথমে ডকুমেন্ট আপলোড করুন'
                  }
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-red-700/30 bg-white px-3 py-2 text-center text-xs font-semibold leading-snug text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-red-500/40 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30 dark:disabled:border-slate-800 dark:disabled:text-slate-600"
                >
                  {isExtractingAi ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    {isExtractingAi
                      ? 'AI বাংলা ও ইংরেজিতে তথ্য পড়ছে...'
                      : 'AI দিয়ে NID/জন্মনিবন্ধন থেকে অটো-ফিল করুন'}
                  </span>
                </button>
              </div>
            </div>

            {aiStatusMessage && (
              <div
                role="status"
                className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  aiStatusMessage.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
                }`}
              >
                {aiStatusMessage.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>{aiStatusMessage.text}</span>
              </div>
            )}

            {errors.nidPhoto && (
              <p className="mt-3 text-xs font-medium text-red-700 dark:text-red-400">
                {errors.nidPhoto}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Step 1 Primary Action: Proceed to Preview */}
      <div className="flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          সকল আবশ্যক (*) তথ্য ও ছবি পূরণ করে পরবর্তী ধাপে ২-পৃষ্ঠার অফিশিয়াল A4 প্রিভিউ যাচাই করুন।
        </p>
        <button
          type="submit"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-red-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          <span className="whitespace-nowrap">পরবর্তী ধাপ: প্রিভিউ দেখুন (Proceed to Preview)</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      </div>
    </form>
  );
}
