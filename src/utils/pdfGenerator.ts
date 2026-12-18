import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export const A4_WIDTH_PX = 794; // exact 210mm at 96dpi
export const A4_HEIGHT_PX = 1123; // exact 297mm at 96dpi
export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
const MAX_PDF_BASE64_BYTES = 3.8 * 1024 * 1024; // Keep safely under ~4MB payload ceiling

export interface GeneratedPdfResult {
  pdfBase64: string;
  byteSize: number;
  filename: string;
  download: () => void;
}

export interface PdfPlacement {
  renderWidth: number;
  renderHeight: number;
  offsetX: number;
  offsetY: number;
}

export function computeProportionalPdfPlacement(
  canvasWidth: number,
  canvasHeight: number,
  pageWidthMm: number = A4_WIDTH_MM,
  pageHeightMm: number = A4_HEIGHT_MM
): PdfPlacement {
  if (canvasWidth <= 0 || canvasHeight <= 0) {
    return {
      renderWidth: pageWidthMm,
      renderHeight: pageHeightMm,
      offsetX: 0,
      offsetY: 0,
    };
  }

  const ratio = Math.min(pageWidthMm / canvasWidth, pageHeightMm / canvasHeight);
  const renderWidth = canvasWidth * ratio;
  const renderHeight = canvasHeight * ratio;
  const offsetX = (pageWidthMm - renderWidth) / 2;
  const offsetY = 0;

  return { renderWidth, renderHeight, offsetX, offsetY };
}

function addCanvasPageToPdf(pdf: jsPDF, canvas: HTMLCanvasElement, jpegQuality: number): void {
  const imgData = canvas.toDataURL('image/jpeg', jpegQuality);
  const { renderWidth, renderHeight, offsetX, offsetY } = computeProportionalPdfPlacement(
    canvas.width,
    canvas.height,
    A4_WIDTH_MM,
    A4_HEIGHT_MM
  );
  pdf.addImage(imgData, 'JPEG', offsetX, offsetY, renderWidth, renderHeight, undefined, 'FAST');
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

  addCanvasPageToPdf(pdf, page1Canvas, jpegQuality);

  pdf.addPage('a4', 'portrait');
  addCanvasPageToPdf(pdf, page2Canvas, jpegQuality);

  return pdf;
}

function extractRawPdfBase64(pdf: jsPDF): string {
  const dataUri = pdf.output('datauristring');
  const commaIdx = dataUri.indexOf(',');
  return commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
}

async function waitForImagesLoaded(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 4000);
          const done = () => {
            window.clearTimeout(timer);
            resolve();
          };
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        });
      }
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => undefined);
      }
    })
  );
}

async function captureSheetOffscreen(sourceEl: HTMLElement): Promise<HTMLCanvasElement> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${A4_WIDTH_PX}px`;
  host.style.minHeight = `${A4_HEIGHT_PX}px`;
  host.style.backgroundColor = '#ffffff';
  host.style.transform = 'none';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.style.setProperty('zoom', '1', 'important');
  clone.style.width = `${A4_WIDTH_PX}px`;
  clone.style.minHeight = `${A4_HEIGHT_PX}px`;
  clone.style.maxWidth = 'none';
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';
  clone.style.backgroundColor = '#ffffff';

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await waitForImagesLoaded(clone);

    const captureScale = Math.min(Math.max(window.devicePixelRatio || 2, 2), 2.5);

    return await html2canvas(clone, {
      scale: captureScale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      width: A4_WIDTH_PX,
      windowWidth: A4_WIDTH_PX,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc, clonedNode) => {
        clonedDoc.documentElement.style.backgroundColor = '#ffffff';
        clonedDoc.body.style.backgroundColor = '#ffffff';
        clonedDoc.body.style.color = '#0f172a';
        if (clonedNode instanceof HTMLElement) {
          clonedNode.style.setProperty('zoom', '1', 'important');
          clonedNode.style.transform = 'none';
          clonedNode.style.width = `${A4_WIDTH_PX}px`;
          clonedNode.style.minHeight = `${A4_HEIGHT_PX}px`;
        }
      },
    });
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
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

  const qualitySteps = [0.95, 0.9, 0.82, 0.72];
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
