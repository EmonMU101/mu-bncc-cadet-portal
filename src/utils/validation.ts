import type { CadetFormData, SubmissionPayload, ValidationErrors } from '../types/cadet';

export const CADET_RANK_OPTIONS = [
  'ক্যাডেট (Cadet)',
  'ক্যাডেট ল্যান্স কর্পোরাল (Cadet Lance Corporal)',
  'ক্যাডেট কর্পোরাল (Cadet Corporal)',
  'ক্যাডেট সার্জেন্ট (Cadet Sergeant)',
  'ক্যাডেট আন্ডার অফিসার (Cadet Under Officer - CUO)',
] as const;

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

const ENGLISH_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toBanglaDigits(input: string): string {
  return input.replace(/[0-9]/g, (digit) => BANGLA_DIGIT_MAP[digit] ?? digit);
}

export function toEnglishDigits(input: string): string {
  return input.replace(/[০-৯]/g, (digit) => ENGLISH_DIGIT_MAP[digit] ?? digit);
}

export function splitCadetRank(rank: string): { rankBn: string; rankEn: string } {
  const trimmed = rank.trim();
  if (!trimmed) {
    return { rankBn: '', rankEn: '' };
  }
  const match = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return {
      rankBn: match[1].trim(),
      rankEn: match[2].trim(),
    };
  }
  return {
    rankBn: trimmed,
    rankEn: '',
  };
}

export const CHRONIC_DISEASE_OPTIONS = [
  { id: 'asthma', labelBn: 'হাঁপানি', labelEn: 'Asthma' },
  { id: 'diabetes', labelBn: 'ডায়াবেটিস', labelEn: 'Diabetes' },
  { id: 'heart', labelBn: 'হৃদরোগ', labelEn: 'Heart Disease' },
  { id: 'hypertension', labelBn: 'উচ্চ রক্তচাপ', labelEn: 'Hypertension' },
  { id: 'epilepsy', labelBn: 'মৃগী রোগ', labelEn: 'Epilepsy' },
] as const;

export const INITIAL_CADET_FORM: CadetFormData = {
  nameBn: '',
  nameEn: '',
  cadetNo: '',
  rank: '',
  email: '',
  cadetMobile: '',
  presentAddressBn: '',
  sameAsPresentAddress: false,
  permanentAddressBn: '',
  sscReg: '',
  hscReg: '',
  fatherNameBn: '',
  fatherNameEn: '',
  motherNameBn: '',
  motherNameEn: '',
  parentsPhone: '',
  annualIncome: '',
  workplaceAddressBn: '',
  siblings: '',
  skillsBn: '',
  jobHistoryStatus: 'না',
  jobHistoryDetails: '',
  chronicDiseases: [],
  otherChronicDisease: '',
  noChronicDisease: false,
  cadetPhoto: null,
  nidPhoto: null,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCadetForm(data: CadetFormData): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!data.cadetNo.trim()) {
    errors.cadetNo = 'ক্যাডেট নাম্বার আবশ্যক (Cadet number is required)';
  }
  if (!data.rank.trim()) {
    errors.rank = 'ক্যাডেটের পদবী নির্বাচন আবশ্যক (Cadet rank is required)';
  }
  if (!data.nameBn.trim()) {
    errors.nameBn = 'বাংলায় পূর্ণ নাম আবশ্যক (Bengali full name is required)';
  }
  if (!data.nameEn.trim()) {
    errors.nameEn = 'ইংরেজিতে পূর্ণ নাম আবশ্যক (English full name is required)';
  }
  if (!data.email.trim()) {
    errors.email = 'ইমেইল ঠিকানা আবশ্যক (Email address is required)';
  } else if (!EMAIL_PATTERN.test(data.email.trim())) {
    errors.email = 'সঠিক ইমেইল ঠিকানা দিন (Please enter a valid email address)';
  }
  if (!data.cadetMobile.trim()) {
    errors.cadetMobile = 'ক্যাডেটের মোবাইল নম্বর আবশ্যক (Cadet mobile number is required)';
  }
  if (!data.presentAddressBn.trim()) {
    errors.presentAddressBn = 'বর্তমান ঠিকানা আবশ্যক (Present address is required)';
  }
  if (!data.permanentAddressBn.trim()) {
    errors.permanentAddressBn = 'স্থায়ী ঠিকানা আবশ্যক (Permanent address is required)';
  }
  if (!data.sscReg.trim()) {
    errors.sscReg = 'এসএসসি রেজিস্ট্রেশন নাম্বার আবশ্যক (SSC registration number is required)';
  }
  if (!data.hscReg.trim()) {
    errors.hscReg = 'এইচএসসি রেজিস্ট্রেশন নাম্বার আবশ্যক (HSC registration number is required)';
  }

  if (!data.fatherNameBn.trim()) {
    errors.fatherNameBn = 'বাংলায় পিতার নাম আবশ্যক (Father\'s Bengali name is required)';
  }
  if (!data.fatherNameEn.trim()) {
    errors.fatherNameEn = 'ইংরেজিতে পিতার নাম আবশ্যক (Father\'s English name is required)';
  }
  if (!data.motherNameBn.trim()) {
    errors.motherNameBn = 'বাংলায় মাতার নাম আবশ্যক (Mother\'s Bengali name is required)';
  }
  if (!data.motherNameEn.trim()) {
    errors.motherNameEn = 'ইংরেজিতে মাতার নাম আবশ্যক (Mother\'s English name is required)';
  }
  if (!data.parentsPhone.trim()) {
    errors.parentsPhone = 'পিতামাতার মোবাইল নাম্বার আবশ্যক (Parents\' mobile number is required)';
  }

  if (data.jobHistoryStatus === 'হ্যাঁ' && !data.jobHistoryDetails.trim()) {
    errors.jobHistoryDetails = 'বিস্তারিত তথ্য উল্লেখ করুন (Please provide dismissal/resignation details)';
  }

  if (!data.cadetPhoto) {
    errors.cadetPhoto = 'ক্যাডেটের পাসপোর্ট সাইজ ছবি আপলোড করুন (Passport-size cadet photo is required)';
  }
  if (!data.nidPhoto) {
    errors.nidPhoto = 'জন্মনিবন্ধন অথবা এনআইডি-এর ছবি আপলোড করুন (Birth Certificate or NID photocopy is required)';
  }

  return errors;
}

export function formatMedicalHistory(data: CadetFormData): string {
  if (data.noChronicDisease) {
    return 'কোনো রোগ নেই (None)';
  }

  const items: string[] = [...data.chronicDiseases];
  if (data.otherChronicDisease.trim()) {
    items.push(`অন্যান্য: ${data.otherChronicDisease.trim()}`);
  }

  return items.length > 0 ? items.join(', ') : 'কোনো রোগ নেই / উল্লিখিত নয়';
}

export function formatJobHistory(data: CadetFormData): string {
  if (data.jobHistoryStatus === 'হ্যাঁ') {
    const details = data.jobHistoryDetails.trim();
    return details ? `হ্যাঁ — ${details}` : 'হ্যাঁ';
  }
  return 'না (No)';
}

export function buildSubmissionPayload(
  data: CadetFormData,
  docxBase64: string
): SubmissionPayload {
  return {
    submittedAt: new Date().toISOString(),
    cadetNo: toEnglishDigits(data.cadetNo.trim()),
    rank: data.rank.trim(),
    nameBn: data.nameBn.trim(),
    nameEn: data.nameEn.trim(),
    fatherNameBn: data.fatherNameBn.trim(),
    fatherNameEn: data.fatherNameEn.trim(),
    motherNameBn: data.motherNameBn.trim(),
    motherNameEn: data.motherNameEn.trim(),
    parentsPhone: data.parentsPhone.trim(),
    sscReg: data.sscReg.trim(),
    hscReg: data.hscReg.trim(),
    email: data.email.trim(),
    cadetMobile: data.cadetMobile.trim(),
    presentAddressBn: data.presentAddressBn.trim(),
    permanentAddressBn: data.permanentAddressBn.trim(),
    skillsBn: data.skillsBn.trim() || 'উল্লিখিত নয়',
    annualIncome: data.annualIncome.trim() || 'উল্লিখিত নয়',
    workplaceAddressBn: data.workplaceAddressBn.trim() || 'উল্লিখিত নয়',
    siblings: data.siblings.trim() || 'উল্লিখিত নয়',
    jobHistory: formatJobHistory(data),
    medicalHistory: formatMedicalHistory(data),
    docxBase64,
  };
}

export function calculateFormCompletion(data: CadetFormData): { completed: number; total: number } {
  const checks = [
    Boolean(data.nameBn.trim()),
    Boolean(data.nameEn.trim()),
    Boolean(data.cadetNo.trim()),
    Boolean(data.rank.trim()),
    Boolean(data.email.trim() && EMAIL_PATTERN.test(data.email.trim())),
    Boolean(data.cadetMobile.trim()),
    Boolean(data.presentAddressBn.trim()),
    Boolean(data.permanentAddressBn.trim()),
    Boolean(data.sscReg.trim()),
    Boolean(data.hscReg.trim()),
    Boolean(data.fatherNameBn.trim()),
    Boolean(data.fatherNameEn.trim()),
    Boolean(data.motherNameBn.trim()),
    Boolean(data.motherNameEn.trim()),
    Boolean(data.parentsPhone.trim()),
    Boolean(data.cadetPhoto),
    Boolean(data.nidPhoto),
  ];

  return {
    completed: checks.filter(Boolean).length,
    total: checks.length,
  };
}
