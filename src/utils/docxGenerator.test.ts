import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import {
  A4_PAGE_HEIGHT_TWIPS,
  A4_PAGE_WIDTH_TWIPS,
  base64ToUint8Array,
  buildDocxFilename,
  deriveShortName,
  generateCadetDocx,
  getDocxImageType,
  scaleImageDimensions,
} from './docxGenerator';
import { INITIAL_CADET_FORM } from './validation';
import type { CadetFormData, CompressedImageAsset } from '../types/cadet';

// Two distinct 1x1 pixel valid PNGs so docx stores two separate media entries
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const ALT_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function readZipTextEntries(zipBuffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  // Locate End of Central Directory (signature 0x06054b50)
  let eocdOffset = -1;
  for (let i = zipBuffer.length - 22; i >= Math.max(0, zipBuffer.length - 65557); i -= 1) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  assert.ok(eocdOffset >= 0, 'Valid ZIP End of Central Directory header required');

  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  let ptr = cdOffset;
  for (let idx = 0; idx < totalEntries; idx += 1) {
    assert.equal(zipBuffer.readUInt32LE(ptr), 0x02014b50, 'Central directory signature');
    const compressionMethod = zipBuffer.readUInt16LE(ptr + 10);
    const compressedSize = zipBuffer.readUInt32LE(ptr + 20);
    const fileNameLen = zipBuffer.readUInt16LE(ptr + 28);
    const extraLen = zipBuffer.readUInt16LE(ptr + 30);
    const commentLen = zipBuffer.readUInt16LE(ptr + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(ptr + 42);
    const name = zipBuffer.toString('utf8', ptr + 46, ptr + 46 + fileNameLen);

    const lfhNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
    const lfhExtraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const rawSlice = zipBuffer.subarray(dataStart, dataStart + compressedSize);

    const content = compressionMethod === 8 ? inflateRawSync(rawSlice) : rawSlice;
    entries.set(name, content);

    ptr += 46 + fileNameLen + extraLen + commentLen;
  }

  return entries;
}

function makeAsset(
  width: number,
  height: number,
  base64: string = TINY_PNG_BASE64
): CompressedImageAsset {
  return {
    base64,
    mimeType: 'image/png',
    dataUrl: `data:image/png;base64,${base64}`,
    width,
    height,
  };
}

function makeSampleForm(): CadetFormData {
  return {
    ...INITIAL_CADET_FORM,
    cadetNo: '২৫০৭১৭৬২',
    rank: 'ক্যাডেট কর্পোরাল (Cadet Corporal)',
    nameBn: 'মোঃ রফিকুল ইসলাম',
    nameEn: 'MD. RAFIQUL ISLAM',
    email: 'rafiq@example.com',
    cadetMobile: '০১৭১১০০০০০০',
    presentAddressBn: 'জিন্দাবাজার, সিলেট-৩১০০',
    permanentAddressBn: 'গোলাপগঞ্জ, সিলেট-৩১৬০',
    sscReg: '1712345678',
    hscReg: '1912345678',
    fatherNameBn: 'মোঃ শফিকুল ইসলাম',
    fatherNameEn: 'MD. SHAFIQUL ISLAM',
    motherNameBn: 'রহিমা বেগম',
    motherNameEn: 'RAHIMA BEGUM',
    parentsPhone: '01711000000',
    annualIncome: '450000',
    workplaceAddressBn: 'আম্বরখানা, সিলেট',
    siblings: '2',
    skillsBn: 'বিতর্ক, ড্রিল',
    jobHistoryStatus: 'না',
    noChronicDisease: true,
    cadetPhoto: makeAsset(400, 500, TINY_PNG_BASE64),
    nidPhoto: makeAsset(1200, 800, ALT_PNG_BASE64),
  };
}

test('deriveShortName extracts last word of nameEn or falls back to nameBn', () => {
  assert.equal(deriveShortName('RAHAD AHMED EMON', 'রাহাদ আহমেদ ইমন'), 'EMON');
  assert.equal(deriveShortName('  EMON  ', ''), 'EMON');
  assert.equal(deriveShortName('', 'মোঃ রফিকুল ইসলাম'), 'ইসলাম');
  assert.equal(deriveShortName('   ', '   '), 'Profile');
});

test('buildDocxFilename formats cadet number and derived short name and strips invalid chars', () => {
  assert.equal(buildDocxFilename('BNCC-MU-24018', 'ISLAM'), 'BNCC-MU-24018 - ISLAM.docx');
  assert.equal(buildDocxFilename('', ''), 'Cadet - Profile.docx');
  assert.equal(buildDocxFilename('MU/24:01', 'Rafiq*'), 'MU-24-01 - Rafiq-.docx');
});

test('getDocxImageType maps MIME types safely to docx image types', () => {
  assert.equal(getDocxImageType('image/png'), 'png');
  assert.equal(getDocxImageType('image/jpeg'), 'jpg');
  assert.equal(getDocxImageType('image/gif'), 'gif');
  assert.equal(getDocxImageType('image/bmp'), 'bmp');
  assert.equal(getDocxImageType(undefined), 'jpg');
});

test('scaleImageDimensions preserves aspect ratio within bounding box', () => {
  assert.deepEqual(scaleImageDimensions(1200, 800, 600, 740), { width: 600, height: 400 });
  assert.deepEqual(scaleImageDimensions(400, 500, 96, 120), { width: 96, height: 120 });
  assert.deepEqual(scaleImageDimensions(800, 1600, 600, 740), { width: 370, height: 740 });
});

test('base64ToUint8Array decodes raw base64 and data URIs cleanly', () => {
  const fromRaw = base64ToUint8Array(TINY_PNG_BASE64);
  const fromUri = base64ToUint8Array(`data:image/png;base64,${TINY_PNG_BASE64}`);
  assert.deepEqual(fromRaw, fromUri);
  assert.equal(fromRaw[0], 0x89);
  assert.equal(fromRaw[1], 0x50); // PNG magic bytes
});

test('generateCadetDocx builds valid A4 2-page .docx archive with Bengali/English table and embedded images', async () => {
  const form = makeSampleForm();
  const result = await generateCadetDocx(form);

  assert.equal(result.filename, '25071762 - ISLAM.docx');
  assert.ok(result.byteSize > 1000);
  assert.ok(result.docxBase64.startsWith('UEsDB'), 'Expected PK zip base64 header');

  const entries = readZipTextEntries(Buffer.from(result.docxBase64, 'base64'));
  const documentXml = entries.get('word/document.xml')?.toString('utf8');
  assert.ok(documentXml, 'word/document.xml must exist inside .docx');

  // Verify A4 page dimensions in twips
  assert.ok(documentXml.includes(`w:w="${A4_PAGE_WIDTH_TWIPS}"`));
  assert.ok(documentXml.includes(`w:h="${A4_PAGE_HEIGHT_TWIPS}"`));

  // Verify Page 1 institutional header, stacked bilingual cadetNo & rank, cadetMobile, and Page 2 break
  assert.ok(documentXml.includes('Metropolitan University BNCC Platoon'));
  assert.ok(documentXml.includes('২৫০৭১৭৬২'));
  assert.ok(documentXml.includes('25071762'));
  assert.ok(documentXml.includes('ক্যাডেট কর্পোরাল'));
  assert.ok(documentXml.includes('Cadet Corporal'));
  assert.equal(documentXml.includes('ক্যাডেট কর্পোরাল (Cadet Corporal)'), false);
  assert.ok(documentXml.includes('ক্যাডেটের মোবাইল নম্বর'));
  assert.ok(documentXml.includes('০১৭১১০০০০০০'));
  assert.ok(documentXml.includes('মোঃ রফিকুল ইসলাম'));
  assert.ok(documentXml.includes('MD. RAFIQUL ISLAM'));
  assert.ok(documentXml.includes('গোলাপগঞ্জ, সিলেট-৩১৬০'));
  assert.ok(documentXml.includes('তথ্যের বিবরণ'));
  assert.ok(documentXml.includes('প্রদত্ত তথ্য'));
  assert.equal(documentXml.includes('(Field)'), false);
  assert.equal(documentXml.includes('(Particulars · বাংলা ও English)'), false);
  assert.equal(documentXml.includes('ডাকনাম'), false);
  assert.equal(documentXml.includes('Nickname'), false);
  assert.ok(documentXml.includes('w:type="page"'));
  assert.ok(documentXml.includes('সংযুক্ত ডকুমেন্ট (Attached Documents)'));

  // Verify both uploaded images were packed under word/media/
  const mediaFiles = Array.from(entries.keys()).filter((name) => name.startsWith('word/media/'));
  assert.equal(mediaFiles.length, 2);
});
