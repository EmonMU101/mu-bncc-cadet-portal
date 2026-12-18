import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableBorders,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import type { CadetFormData, CompressedImageAsset } from '../types/cadet';
import {
  formatJobHistory,
  formatMedicalHistory,
  splitCadetRank,
  toBanglaDigits,
  toEnglishDigits,
} from './validation';

// Exact A4 portrait dimensions in twips (210mm x 297mm)
export const A4_PAGE_WIDTH_TWIPS = 11906;
export const A4_PAGE_HEIGHT_TWIPS = 16838;

const PAGE_MARGIN_TOP = 640;
const PAGE_MARGIN_BOTTOM = 640;
const PAGE_MARGIN_LEFT = 720;
const PAGE_MARGIN_RIGHT = 720;

// Printable content width: 11906 - 720 - 720 = 10466 twips
const CONTENT_WIDTH_TWIPS = A4_PAGE_WIDTH_TWIPS - PAGE_MARGIN_LEFT - PAGE_MARGIN_RIGHT;

const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// Unicode-friendly font stack supporting both Bengali (Kalpurush / Noto Sans Bengali) and English (Calibri)
const DOCUMENT_RUN_FONTS = {
  ascii: 'Calibri',
  hAnsi: 'Calibri',
  cs: 'Kalpurush',
  eastAsia: 'Noto Sans Bengali',
} as const;

const BRAND_CRIMSON = '8B1E24';
const HEADER_SLATE = '1E293B';
const MUTED_SLATE = '475569';
const BORDER_SLATE = 'CBD5E1';
const ZEBRA_SLATE = 'F8FAFC';

export interface GeneratedDocxResult {
  docxBase64: string;
  byteSize: number;
  filename: string;
  download: () => void;
}

interface DocxFieldRow {
  num: string;
  labelBn: string;
  labelEn: string;
  valueBn?: string;
  valueEn?: string;
  singleValue?: string;
}

export function base64ToUint8Array(base64OrDataUrl: string): Uint8Array {
  const commaIdx = base64OrDataUrl.indexOf(',');
  const rawBase64 = commaIdx >= 0 ? base64OrDataUrl.slice(commaIdx + 1) : base64OrDataUrl;
  const cleaned = rawBase64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function getDocxImageType(mimeType?: string): 'jpg' | 'png' | 'gif' | 'bmp' {
  const normalized = (mimeType || '').toLowerCase();
  if (normalized.includes('png')) return 'png';
  if (normalized.includes('gif')) return 'gif';
  if (normalized.includes('bmp')) return 'bmp';
  return 'jpg';
}

export function scaleImageDimensions(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  const safeW = width > 0 ? width : maxWidth;
  const safeH = height > 0 ? height : maxHeight;
  const ratio = Math.min(maxWidth / safeW, maxHeight / safeH);
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

function sanitizeFilenamePart(value: string, fallback: string): string {
  const cleaned = value
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

export function deriveShortName(nameEn: string, nameBn: string): string {
  const preferred = nameEn.trim() || nameBn.trim();
  if (!preferred) return 'Profile';
  const words = preferred.split(/\s+/).filter(Boolean);
  return words[words.length - 1] || 'Profile';
}

export function buildDocxFilename(cadetNo: string, shortName: string): string {
  const safeCadetNo = sanitizeFilenamePart(cadetNo, 'Cadet');
  const safeShortName = sanitizeFilenamePart(shortName, 'Profile');
  return `${safeCadetNo} - ${safeShortName}.docx`;
}

function buildTextRun(
  text: string,
  options: {
    bold?: boolean;
    size?: number;
    color?: string;
    italics?: boolean;
  } = {}
): TextRun {
  return new TextRun({
    text,
    bold: options.bold,
    size: options.size ?? 19,
    color: options.color ?? '0F172A',
    italics: options.italics,
    font: DOCUMENT_RUN_FONTS,
  });
}

function buildImageRun(
  asset: CompressedImageAsset,
  maxWidth: number,
  maxHeight: number,
  altTitle: string
): ImageRun {
  const scaled = scaleImageDimensions(asset.width, asset.height, maxWidth, maxHeight);
  const bytes = base64ToUint8Array(asset.base64 || asset.dataUrl);
  return new ImageRun({
    type: getDocxImageType(asset.mimeType),
    data: bytes,
    transformation: {
      width: scaled.width,
      height: scaled.height,
    },
    altText: {
      title: altTitle,
      description: altTitle,
      name: altTitle,
    },
  });
}

function buildCadetRows(formData: CadetFormData): DocxFieldRow[] {
  const trimmedCadetNo = formData.cadetNo.trim();
  const { rankBn, rankEn } = splitCadetRank(formData.rank);

  return [
    {
      num: '০১',
      labelBn: 'ক্যাডেট নাম্বার',
      labelEn: 'Cadet Number',
      valueBn: trimmedCadetNo ? toBanglaDigits(trimmedCadetNo) : '—',
      valueEn: trimmedCadetNo ? toEnglishDigits(trimmedCadetNo) : undefined,
    },
    {
      num: '০২',
      labelBn: 'ক্যাডেটের পদবী',
      labelEn: 'Cadet Rank',
      valueBn: rankBn || '—',
      valueEn: rankEn || undefined,
    },
    {
      num: '০৩',
      labelBn: 'ক্যাডেটের পূর্ণ নাম',
      labelEn: 'Cadet Full Name',
      valueBn: formData.nameBn.trim() || '—',
      valueEn: formData.nameEn.trim() || '—',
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
    },
    {
      num: '০৯',
      labelBn: 'এইচএসসি রেজিস্ট্রেশন নাম্বার',
      labelEn: 'HSC Registration No.',
      singleValue: formData.hscReg.trim() || '—',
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
    },
    {
      num: '১৩',
      labelBn: 'পিতামাতার বার্ষিক আয়',
      labelEn: 'Estimated Annual Income',
      singleValue: formData.annualIncome.trim() || '—',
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
}

function buildHeaderTable(formData: CadetFormData): Table {
  const leftWidth = 8666;
  const rightWidth = CONTENT_WIDTH_TWIPS - leftWidth; // 1800 twips (~120px)

  const photoCellParagraphs: Paragraph[] = formData.cadetPhoto
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [buildImageRun(formData.cadetPhoto, 96, 120, 'Cadet Passport Photo')],
        }),
      ]
    : [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 120, after: 40 },
          children: [buildTextRun('Passport Photo', { size: 17, bold: true, color: MUTED_SLATE })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [buildTextRun('পাসপোর্ট ছবি', { size: 17, color: MUTED_SLATE })],
        }),
      ];

  return new Table({
    width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
    columnWidths: [leftWidth, rightWidth],
    layout: TableLayoutType.FIXED,
    borders: TableBorders.NONE,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: leftWidth, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            borders: TableBorders.NONE,
            margins: { top: 0, bottom: 80, left: 0, right: 160 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 40 },
                children: [
                  buildTextRun('7 BNCC Battalion · Mainamati Regiment', {
                    bold: true,
                    size: 19,
                    color: BRAND_CRIMSON,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 40 },
                children: [
                  buildTextRun('Metropolitan University BNCC Platoon', {
                    bold: true,
                    size: 32,
                    color: HEADER_SLATE,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 30 },
                children: [
                  buildTextRun('Cadet Information Form · ক্যাডেট তথ্য ফরম', {
                    bold: true,
                    size: 21,
                    color: '334155',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  buildTextRun('Official Platoon Record · Sylhet, Bangladesh', {
                    size: 17,
                    color: MUTED_SLATE,
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: rightWidth, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            shading: { fill: ZEBRA_SLATE, type: ShadingType.CLEAR },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
              left: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
              right: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
            },
            margins: { top: 40, bottom: 40, left: 40, right: 40 },
            children: photoCellParagraphs,
          }),
        ],
      }),
    ],
  });
}

function buildDataTable(formData: CadetFormData): Table {
  const colNoWidth = 680;
  const colLabelWidth = 3426;
  const colValueWidth = CONTENT_WIDTH_TWIPS - colNoWidth - colLabelWidth; // 6360 twips

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
  };

  const compactMargins = {
    top: 40,
    bottom: 40,
    left: 100,
    right: 100,
  };

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      new TableCell({
        width: { size: colNoWidth, type: WidthType.DXA },
        shading: { fill: HEADER_SLATE, type: ShadingType.CLEAR },
        verticalAlign: VerticalAlign.CENTER,
        borders: cellBorders,
        margins: compactMargins,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [buildTextRun('নং', { bold: true, size: 19, color: 'FFFFFF' })],
          }),
        ],
      }),
      new TableCell({
        width: { size: colLabelWidth, type: WidthType.DXA },
        shading: { fill: HEADER_SLATE, type: ShadingType.CLEAR },
        verticalAlign: VerticalAlign.CENTER,
        borders: cellBorders,
        margins: compactMargins,
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              buildTextRun('তথ্যের বিবরণ', { bold: true, size: 19, color: 'FFFFFF' }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: colValueWidth, type: WidthType.DXA },
        shading: { fill: HEADER_SLATE, type: ShadingType.CLEAR },
        verticalAlign: VerticalAlign.CENTER,
        borders: cellBorders,
        margins: compactMargins,
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              buildTextRun('প্রদত্ত তথ্য', {
                bold: true,
                size: 19,
                color: 'FFFFFF',
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const rows = buildCadetRows(formData);
  const dataRows = rows.map((row, idx) => {
    const rowFill = idx % 2 === 1 ? ZEBRA_SLATE : 'FFFFFF';
    const valueParagraphs: Paragraph[] =
      row.singleValue !== undefined
        ? [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [buildTextRun(row.singleValue, { size: 19, color: '0F172A' })],
            }),
          ]
        : [
            new Paragraph({
              spacing: { before: 0, after: row.valueEn ? 15 : 0 },
              children: [buildTextRun(row.valueBn || '—', { bold: true, size: 19, color: '0F172A' })],
            }),
            ...(row.valueEn
              ? [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [buildTextRun(row.valueEn, { size: 18, color: '334155' })],
                  }),
                ]
              : []),
          ];

    return new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: colNoWidth, type: WidthType.DXA },
          shading: { fill: rowFill, type: ShadingType.CLEAR },
          verticalAlign: VerticalAlign.CENTER,
          borders: cellBorders,
          margins: compactMargins,
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0 },
              children: [buildTextRun(row.num, { bold: true, size: 19, color: '0F172A' })],
            }),
          ],
        }),
        new TableCell({
          width: { size: colLabelWidth, type: WidthType.DXA },
          shading: { fill: rowFill, type: ShadingType.CLEAR },
          verticalAlign: VerticalAlign.TOP,
          borders: cellBorders,
          margins: compactMargins,
          children: [
            new Paragraph({
              spacing: { before: 0, after: 10 },
              children: [buildTextRun(row.labelBn, { bold: true, size: 18, color: HEADER_SLATE })],
            }),
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [buildTextRun(row.labelEn, { size: 16, color: MUTED_SLATE })],
            }),
          ],
        }),
        new TableCell({
          width: { size: colValueWidth, type: WidthType.DXA },
          shading: { fill: rowFill, type: ShadingType.CLEAR },
          verticalAlign: VerticalAlign.TOP,
          borders: cellBorders,
          margins: compactMargins,
          children: valueParagraphs,
        }),
      ],
    });
  });

  return new Table({
    width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
    columnWidths: [colNoWidth, colLabelWidth, colValueWidth],
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: BORDER_SLATE },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_SLATE },
      left: { style: BorderStyle.SINGLE, size: 6, color: BORDER_SLATE },
      right: { style: BorderStyle.SINGLE, size: 6, color: BORDER_SLATE },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
    },
    rows: [headerRow, ...dataRows],
  });
}

function buildPageTwoChildren(formData: CadetFormData): Array<Paragraph | Table> {
  const { rankBn, rankEn } = splitCadetRank(formData.rank);
  const rankDisplay = rankEn ? `${rankBn} · ${rankEn}` : rankBn;
  const normalizedCadetNo = toEnglishDigits(formData.cadetNo.trim());
  const cadetTitle = [
    formData.nameEn.trim() || formData.nameBn.trim() || 'Cadet',
    rankDisplay,
    normalizedCadetNo,
  ]
    .filter(Boolean)
    .join(' · ');

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      spacing: { before: 0, after: 60 },
      children: [new PageBreak()],
    }),
    new Paragraph({
      spacing: { before: 0, after: 40 },
      children: [
        buildTextRun('Metropolitan University BNCC Platoon · 7 BNCC Battalion', {
          bold: true,
          size: 19,
          color: BRAND_CRIMSON,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 40 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: BRAND_CRIMSON },
      },
      children: [
        buildTextRun('সংযুক্ত ডকুমেন্ট (Attached Documents)', {
          bold: true,
          size: 28,
          color: HEADER_SLATE,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 80, after: 40 },
      children: [
        buildTextRun(
          'সংযুক্তি: জন্মনিবন্ধন / জাতীয় পরিচয়পত্রের কপি (Birth Certificate / NID)',
          { bold: true, size: 20, color: '334155' }
        ),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 200 },
      children: [buildTextRun(cadetTitle, { size: 18, color: MUTED_SLATE })],
    }),
  ];

  if (formData.nidPhoto) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 120 },
        children: [
          buildImageRun(formData.nidPhoto, 600, 740, 'Birth Certificate or NID Photocopy'),
        ],
      })
    );
  } else {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 120 },
        children: [
          buildTextRun('কোনো জন্মনিবন্ধন বা এনআইডি ছবি সংযুক্ত করা হয়নি।', {
            italics: true,
            size: 20,
            color: MUTED_SLATE,
          }),
        ],
      })
    );
  }

  return children;
}

export function buildCadetDocument(formData: CadetFormData): Document {
  const normalizedCadetNo = toEnglishDigits(formData.cadetNo.trim());
  return new Document({
    creator: 'Metropolitan University BNCC Platoon',
    title: `MU BNCC Cadet Profile - ${normalizedCadetNo || 'Cadet'}`,
    description: 'Official 2-page editable A4 Cadet Profile Form',
    styles: {
      default: {
        document: {
          run: {
            font: DOCUMENT_RUN_FONTS,
            size: 19,
            color: '0F172A',
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_PAGE_WIDTH_TWIPS,
              height: A4_PAGE_HEIGHT_TWIPS,
            },
            margin: {
              top: PAGE_MARGIN_TOP,
              bottom: PAGE_MARGIN_BOTTOM,
              left: PAGE_MARGIN_LEFT,
              right: PAGE_MARGIN_RIGHT,
            },
          },
        },
        children: [
          buildHeaderTable(formData),
          new Paragraph({
            spacing: { before: 40, after: 120 },
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 12, color: BRAND_CRIMSON },
            },
            children: [],
          }),
          buildDataTable(formData),
          ...buildPageTwoChildren(formData),
        ],
      },
    ],
  });
}

export async function generateCadetDocx(
  formData: CadetFormData
): Promise<GeneratedDocxResult> {
  const doc = buildCadetDocument(formData);
  const docxBase64 = await Packer.toBase64String(doc);
  const docxBytes = base64ToUint8Array(docxBase64);
  const shortName = deriveShortName(formData.nameEn, formData.nameBn);
  const normalizedCadetNo = toEnglishDigits(formData.cadetNo.trim());
  const filename = buildDocxFilename(normalizedCadetNo, shortName);

  return {
    docxBase64,
    byteSize: docxBytes.byteLength,
    filename,
    download: () => {
      const blob = new Blob([new Uint8Array(docxBytes)], { type: DOCX_MIME_TYPE });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
}
