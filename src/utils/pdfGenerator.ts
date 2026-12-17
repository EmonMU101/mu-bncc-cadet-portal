import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const A4_WIDTH_PX = 794; // 210mm at 96dpi
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MAX_PDF_BASE64_BYTES = 2.9 * 1024 * 1024; // Keep strictly under 3MB

export interface GeneratedPdfResult {
  pdfBase64: string;
  byteSize: number;
  filename: string;
  download: () => void;
}

function buildPdfFromCanvases(
  page1Canvas: HTMLCanvasElement,
  page2Canvas: HTMLCanvasElement,
  jpegQuality: number
): jsPDF {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const page1Img = page1Canvas.toDataURL('image/jpeg', jpegQuality);
  const page1HeightMm = Math.min(
    A4_HEIGHT_MM,
    (page1Canvas.height * A4_WIDTH_MM) / page1Canvas.width
  );
  pdf.addImage(page1Img, 'JPEG', 0, 0, A4_WIDTH_MM, page1HeightMm, undefined, 'FAST');

  pdf.addPage('a4', 'portrait');
  const page2Img = page2Canvas.toDataURL('image/jpeg', jpegQuality);
  const page2HeightMm = Math.min(
    A4_HEIGHT_MM,
    (page2Canvas.height * A4_WIDTH_MM) / page2Canvas.width
  );
  pdf.addImage(page2Img, 'JPEG', 0, 0, A4_WIDTH_MM, page2HeightMm, undefined, 'FAST');

  return pdf;
}

function extractRawPdfBase64(pdf: jsPDF): string {
  const dataUri = pdf.output('datauristring');
  const commaIdx = dataUri.indexOf(',');
  return commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
}

async function captureSheetOffscreen(sourceEl: HTMLElement): Promise<HTMLCanvasElement> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${A4_WIDTH_PX}px`;
  host.style.backgroundColor = '#ffffff';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.style.zoom = '1';
  clone.style.width = `${A4_WIDTH_PX}px`;
  clone.style.minHeight = '1123px';
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    const imgs = Array.from(clone.querySelectorAll('img'));
    await Promise.all(
      imgs.map(async (img) => {
        if (!img.complete) {
          await new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          });
        }
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => undefined);
        }
      })
    );

    return await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: A4_WIDTH_PX,
      windowWidth: A4_WIDTH_PX,
      onclone: (clonedDoc) => {
        clonedDoc.documentElement.style.backgroundColor = '#ffffff';
        clonedDoc.body.style.backgroundColor = '#ffffff';
        clonedDoc.body.style.color = '#0f172a';
      },
    });
  } finally {
    document.body.removeChild(host);
  }
}

export async function generateCadetA4Pdf(cadetNo: string): Promise<GeneratedPdfResult> {
  const page1El = document.querySelector<HTMLElement>('[data-testid="a4-page-1"]');
  const page2El = document.querySelector<HTMLElement>('[data-testid="a4-page-2"]');

  if (!page1El || !page2El) {
    throw new Error('A4 প্রিভিউ পেজ পাওয়া যায়নি (A4 preview pages are not mounted).');
  }

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const page1Canvas = await captureSheetOffscreen(page1El);
  const page2Canvas = await captureSheetOffscreen(page2El);

  const qualitySteps = [0.85, 0.74, 0.62, 0.5];
  let chosenPdf: jsPDF | null = null;
  let chosenBase64 = '';

  for (const quality of qualitySteps) {
    const candidate = buildPdfFromCanvases(page1Canvas, page2Canvas, quality);
    const b64 = extractRawPdfBase64(candidate);
    chosenPdf = candidate;
    chosenBase64 = b64;
    if (b64.length <= MAX_PDF_BASE64_BYTES) {
      break;
    }
  }

  const finalPdf = chosenPdf!;
  const safeId = cadetNo.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'Cadet';
  const filename = `MU-BNCC-${safeId}-Profile.pdf`;

  return {
    pdfBase64: chosenBase64,
    byteSize: chosenBase64.length,
    filename,
    download: () => finalPdf.save(filename),
  };
}
