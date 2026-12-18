import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CADET_RANK_OPTIONS,
  INITIAL_CADET_FORM,
  validateCadetForm,
  formatMedicalHistory,
  formatJobHistory,
  buildSubmissionPayload,
  calculateFormCompletion,
  toBanglaDigits,
  toEnglishDigits,
  splitCadetRank,
} from './validation';
import type { CadetFormData, CompressedImageAsset } from '../types/cadet';

const SAMPLE_ASSET: CompressedImageAsset = {
  base64: 'ZmFrZWJhc2U2NA==',
  mimeType: 'image/jpeg',
  dataUrl: 'data:image/jpeg;base64,ZmFrZWJhc2U2NA==',
  width: 600,
  height: 750,
};

function makeValidForm(overrides: Partial<CadetFormData> = {}): CadetFormData {
  return {
    ...INITIAL_CADET_FORM,
    nameBn: 'মোঃ রফিকুল ইসলাম',
    nameEn: 'Md. Rafiqul Islam',
    cadetNo: 'BNCC-MU-24018',
    rank: 'ক্যাডেট (Cadet)',
    email: 'rafiqul@example.com',
    cadetMobile: '01711223344',
    presentAddressBn: 'জিন্দাবাজার, সিলেট-৩১০০',
    permanentAddressBn: 'গোলাপগঞ্জ, সিলেট-৩১৬০',
    sscReg: '1712345678',
    hscReg: '1912345678',
    fatherNameBn: 'মোঃ শফিকুল ইসলাম',
    fatherNameEn: 'Md. Shafiqul Islam',
    motherNameBn: 'রহিমা বেগম',
    motherNameEn: 'Rahima Begum',
    parentsPhone: '01711000000',
    cadetPhoto: SAMPLE_ASSET,
    nidPhoto: SAMPLE_ASSET,
    ...overrides,
  };
}

test('validateCadetForm reports all missing required dual-language fields on empty form', () => {
  const errors = validateCadetForm(INITIAL_CADET_FORM);
  assert.equal(Object.keys(errors)[0], 'cadetNo');
  assert.ok(errors.nameBn);
  assert.ok(errors.nameEn);
  assert.ok(errors.cadetNo);
  assert.ok(errors.rank);
  assert.ok(errors.email);
  assert.ok(errors.cadetMobile);
  assert.ok(errors.presentAddressBn);
  assert.ok(errors.permanentAddressBn);
  assert.ok(errors.sscReg);
  assert.ok(errors.hscReg);
  assert.ok(errors.fatherNameBn);
  assert.ok(errors.fatherNameEn);
  assert.ok(errors.motherNameBn);
  assert.ok(errors.motherNameEn);
  assert.ok(errors.parentsPhone);
  assert.ok(errors.cadetPhoto);
  assert.ok(errors.nidPhoto);
  assert.equal(errors.jobHistoryDetails, undefined);
});

test('validateCadetForm validates email format and conditional job history details', () => {
  const invalidForm = makeValidForm({
    email: 'not-an-email',
    jobHistoryStatus: 'হ্যাঁ',
    jobHistoryDetails: '',
  });
  const errors = validateCadetForm(invalidForm);
  assert.ok(errors.email);
  assert.ok(errors.jobHistoryDetails);
});

test('validateCadetForm passes when all required Bn/En fields and images are provided', () => {
  const valid = makeValidForm();
  assert.deepEqual(validateCadetForm(valid), {});
});

test('formatMedicalHistory and formatJobHistory produce expected summaries', () => {
  const none = makeValidForm({
    noChronicDisease: true,
    chronicDiseases: ['হাঁপানি'],
    otherChronicDisease: 'মাইগ্রেন',
  });
  assert.equal(formatMedicalHistory(none), 'কোনো রোগ নেই (None)');

  const multiple = makeValidForm({
    noChronicDisease: false,
    chronicDiseases: ['হাঁপানি', 'ডায়াবেটিস'],
    otherChronicDisease: 'মাইগ্রেন',
  });
  assert.equal(formatMedicalHistory(multiple), 'হাঁপানি, ডায়াবেটিস, অন্যান্য: মাইগ্রেন');

  const jobYes = makeValidForm({
    jobHistoryStatus: 'হ্যাঁ',
    jobHistoryDetails: 'Resigned in 2024',
  });
  assert.equal(formatJobHistory(jobYes), 'হ্যাঁ — Resigned in 2024');
});

test('toBanglaDigits and toEnglishDigits convert digits cleanly while preserving non-digits', () => {
  assert.equal(toBanglaDigits('25071762'), '২৫০৭১৭৬২');
  assert.equal(toBanglaDigits('BNCC-24099'), 'BNCC-২৪০৯৯');
  assert.equal(toEnglishDigits('২৫০৭১৭৬২'), '25071762');
  assert.equal(toEnglishDigits('BNCC-২৪০৯৯'), 'BNCC-24099');
});

test('splitCadetRank splits all 5 CADET_RANK_OPTIONS cleanly without parentheses', () => {
  for (const option of CADET_RANK_OPTIONS) {
    const { rankBn, rankEn } = splitCadetRank(option);
    assert.ok(rankBn.length > 0);
    assert.ok(rankEn.length > 0);
    assert.equal(rankBn.includes('('), false);
    assert.equal(rankEn.includes('('), false);
    assert.equal(rankEn.includes(')'), false);
  }
  assert.deepEqual(splitCadetRank('ক্যাডেট কর্পোরাল (Cadet Corporal)'), {
    rankBn: 'ক্যাডেট কর্পোরাল',
    rankEn: 'Cadet Corporal',
  });
});

test('buildSubmissionPayload includes cadetMobile, normalizes cadetNo to English digits, and keeps docxBase64', () => {
  const form = makeValidForm({
    cadetNo: '২৫০৭১৭৬২',
    cadetMobile: '০১৭১১২২৩৩৪৪',
    annualIncome: '420000',
    siblings: '2',
    skillsBn: 'বিতর্ক ও ফুটবল',
    workplaceAddressBn: 'জিন্দাবাজার, সিলেট',
  });
  const payload = buildSubmissionPayload(form, 'UEsDBBQAAAAIA');
  assert.equal(payload.cadetNo, '25071762');
  assert.equal(payload.rank, 'ক্যাডেট (Cadet)');
  assert.equal(payload.nameBn, 'মোঃ রফিকুল ইসলাম');
  assert.equal(payload.nameEn, 'Md. Rafiqul Islam');
  assert.equal(payload.cadetMobile, '০১৭১১২২৩৩৪৪');
  assert.equal(payload.parentsPhone, '01711000000');
  assert.equal(payload.skillsBn, 'বিতর্ক ও ফুটবল');
  assert.equal(payload.workplaceAddressBn, 'জিন্দাবাজার, সিলেট');
  assert.equal(payload.permanentAddressBn, 'গোলাপগঞ্জ, সিলেট-৩১৬০');
  assert.equal(payload.docxBase64, 'UEsDBBQAAAAIA');
  assert.equal('pdfBase64' in payload, false);
  assert.equal('nicknameBn' in payload, false);
  assert.equal('nicknameEn' in payload, false);
  assert.equal('presentAddressEn' in payload, false);
  assert.equal('permanentAddressEn' in payload, false);
  assert.equal('skillsEn' in payload, false);
  assert.equal('workplaceAddressEn' in payload, false);
  assert.equal('cadetPhotoBase64' in payload, false);
  assert.equal('nidPhotoBase64' in payload, false);
});

test('calculateFormCompletion tracks all 17 required fields accurately', () => {
  assert.deepEqual(calculateFormCompletion(INITIAL_CADET_FORM), { completed: 0, total: 17 });
  assert.deepEqual(calculateFormCompletion(makeValidForm()), { completed: 17, total: 17 });
});
