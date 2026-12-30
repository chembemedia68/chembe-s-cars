import { jsPDF } from 'jspdf';
import {
  downloadAppFileBlob,
  getSignedFileUrl,
  isStoragePath,
} from '../lib/supabaseStorage';
import type { CurrencyCode, Vehicle, VehicleStatus } from '../types/fleet';
import {
  buildHoldSummary,
  buildSpecSheetFilename,
  buildVehicleSpecRows,
  buildVehicleWhatsappUrl,
  collectUniqueVehiclePhotos,
  COMPANY_CONTACT,
  fitContain,
  sanitizePdfText,
} from './specSheetData';

interface LoadedImageAsset {
  dataUrl: string;
  width: number;
  height: number;
  format: 'JPEG' | 'PNG';
}

const RGB = {
  navy: [13, 43, 84] as const,
  navyDark: [8, 28, 56] as const,
  gold: [232, 168, 18] as const,
  goldSoft: [254, 243, 199] as const,
  goldInk: [120, 74, 0] as const,
  emerald: [15, 118, 82] as const,
  emeraldSoft: [220, 245, 234] as const,
  crimson: [165, 32, 42] as const,
  crimsonSoft: [254, 226, 226] as const,
  surface: [244, 246, 250] as const,
  surfaceAlt: [249, 250, 252] as const,
  border: [218, 224, 235] as const,
  ink: [17, 24, 39] as const,
  inkMuted: [71, 85, 105] as const,
  inkSubtle: [100, 116, 139] as const,
  white: [255, 255, 255] as const,
  whiteSoft: [219, 230, 246] as const,
};

function loadHtmlImage(src: string, useCrossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCrossOrigin) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

async function blobToExactImageAsset(
  blob: Blob,
  maxWidthPx: number,
  maxHeightPx: number
): Promise<LoadedImageAsset | null> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(objectUrl, false);
    return renderExactImageToCanvas(img, maxWidthPx, maxHeightPx);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function renderExactImageToCanvas(
  img: HTMLImageElement,
  maxWidthPx: number,
  maxHeightPx: number
): LoadedImageAsset | null {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) return null;

  const fitted = fitContain(natW, natH, maxWidthPx, maxHeightPx);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(fitted.width));
  canvas.height = Math.max(1, Math.round(fitted.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Draw the entire source image at its exact original aspect ratio (zero cropping)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.94),
    width: canvas.width,
    height: canvas.height,
    format: 'JPEG',
  };
}

async function loadLogoAsset(src: string): Promise<LoadedImageAsset | null> {
  try {
    const img = await loadHtmlImage(src, false);
    const maxDim = 900;
    const fitted = fitContain(img.naturalWidth, img.naturalHeight, maxDim, maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(fitted.width));
    canvas.height = Math.max(1, Math.round(fitted.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
      format: 'PNG',
    };
  } catch {
    return null;
  }
}

async function loadVehiclePhotoAsset(
  rawSrc: string,
  maxWidthPx = 1600,
  maxHeightPx = 1200
): Promise<LoadedImageAsset | null> {
  const src = rawSrc.trim();
  if (!src) return null;

  // 1) Resolve private/public Supabase Storage paths directly as a Blob
  //    so uploaded car images never 404 or hit CORS canvas tainting.
  if (isStoragePath(src)) {
    const blob = await downloadAppFileBlob(src);
    if (blob) {
      const asset = await blobToExactImageAsset(blob, maxWidthPx, maxHeightPx);
      if (asset) return asset;
    }
    const signedUrl = await getSignedFileUrl(src);
    if (!signedUrl) return null;
    return loadUrlAsExactAsset(signedUrl, maxWidthPx, maxHeightPx);
  }

  return loadUrlAsExactAsset(src, maxWidthPx, maxHeightPx);
}

async function loadUrlAsExactAsset(
  url: string,
  maxWidthPx: number,
  maxHeightPx: number
): Promise<LoadedImageAsset | null> {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const isLocalOrInline =
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/') ||
    (typeof window !== 'undefined' && trimmed.startsWith(window.location.origin));

  if (isLocalOrInline) {
    try {
      const img = await loadHtmlImage(trimmed, false);
      return renderExactImageToCanvas(img, maxWidthPx, maxHeightPx);
    } catch {
      return null;
    }
  }

  // For cross-origin URLs, fetch with cache:'no-store' first so a previous
  // non-CORS <img> request does not leave a tainted response in the cache.
  try {
    const response = await fetch(trimmed, { mode: 'cors', cache: 'no-store' });
    if (response.ok) {
      const blob = await response.blob();
      if (blob.size > 0) {
        const asset = await blobToExactImageAsset(blob, maxWidthPx, maxHeightPx);
        if (asset) return asset;
      }
    }
  } catch {
    // Fall through to crossOrigin Image load
  }

  try {
    const img = await loadHtmlImage(trimmed, true);
    return renderExactImageToCanvas(img, maxWidthPx, maxHeightPx);
  } catch {
    return null;
  }
}

function drawCheckCircle(
  doc: jsPDF,
  cx: number,
  cy: number,
  color: readonly [number, number, number]
) {
  doc.setFillColor(color[0], color[1], color[2]);
  doc.circle(cx, cy, 1.5, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.35);
  doc.line(cx - 0.68, cy + 0.02, cx - 0.16, cy + 0.56);
  doc.line(cx - 0.16, cy + 0.56, cx + 0.72, cy - 0.5);
}

function drawSectionHeading(doc: jsPDF, title: string, x: number, y: number) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...RGB.navy);
  doc.text(title.toUpperCase(), x, y);
  doc.setDrawColor(...RGB.gold);
  doc.setLineWidth(0.7);
  doc.line(x, y + 1.5, x + 16, y + 1.5);
}

function formatIssueDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export interface GenerateSpecSheetOptions {
  vehicle: Vehicle;
  status: VehicleStatus;
  currency: CurrencyCode;
  exchangeRate?: number;
  listingUrl?: string;
}

export async function createVehicleSpecSheetPdf({
  vehicle,
  status,
  currency,
  exchangeRate,
  listingUrl,
}: GenerateSpecSheetOptions): Promise<{ doc: jsPDF; filename: string }> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm
  const issuedDate = formatIssueDate(new Date());

  const photoSources = collectUniqueVehiclePhotos(vehicle);
  const [logoAsset, ...loadedPhotoAssets] = await Promise.all([
    loadLogoAsset(COMPANY_CONTACT.logoPath),
    ...photoSources.map((src) => loadVehiclePhotoAsset(src, 1600, 1200)),
  ]);
  const photoAsset = loadedPhotoAssets[0] ?? null;
  const galleryItems = loadedPhotoAssets
    .slice(1)
    .map((asset, idx) => (asset ? { asset, photoNumber: idx + 2 } : null))
    .filter((item): item is { asset: LoadedImageAsset; photoNumber: number } => item !== null);

  const holdSummary = buildHoldSummary(vehicle, status, currency, exchangeRate);
  const specRows = buildVehicleSpecRows(vehicle);
  const whatsappUrl = buildVehicleWhatsappUrl(vehicle, currency, exchangeRate);

  doc.setProperties({
    title: `${vehicle.title} (${vehicle.id}) - Spec Sheet`,
    subject: `${COMPANY_CONTACT.legalName} Vehicle Specification Sheet`,
    author: COMPANY_CONTACT.legalName,
    creator: COMPANY_CONTACT.shortName,
  });

  // Top brand accent strip
  doc.setFillColor(...RGB.navy);
  doc.rect(0, 0, pageWidth - 62, 2.8, 'F');
  doc.setFillColor(...RGB.gold);
  doc.rect(pageWidth - 62, 0, 62, 2.8, 'F');

  // Header band with uploaded logo + company identity + document badge
  const headerTopY = 6;
  let textStartX = margin;

  if (logoAsset) {
    const fitted = fitContain(logoAsset.width, logoAsset.height, 39, 25);
    const logoY = headerTopY + (25 - fitted.height) / 2;
    doc.addImage(logoAsset.dataUrl, logoAsset.format, margin, logoY, fitted.width, fitted.height);
    textStartX = margin + fitted.width + 4.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...RGB.navy);
  doc.text(sanitizePdfText(COMPANY_CONTACT.legalName.toUpperCase()), textStartX, 14.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...RGB.inkMuted);
  doc.text(
    sanitizePdfText(`${COMPANY_CONTACT.tagline}  |  ${COMPANY_CONTACT.dealerBadge}`),
    textStartX,
    19
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...RGB.ink);
  doc.text(
    sanitizePdfText(`${COMPANY_CONTACT.phoneDisplay}   ·   ${COMPANY_CONTACT.email}`),
    textStartX,
    23.6
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...RGB.inkSubtle);
  doc.text(sanitizePdfText(COMPANY_CONTACT.yardsSummary), textStartX, 27.6);

  // Right-side document tag
  const badgeW = 42;
  const badgeX = pageWidth - margin - badgeW;
  doc.setFillColor(...RGB.surface);
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(badgeX, 9.2, badgeW, 6.2, 1.4, 1.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...RGB.navy);
  doc.text('VEHICLE SPEC SHEET', badgeX + badgeW / 2, 13.3, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...RGB.ink);
  doc.text(sanitizePdfText(`Stock: ${vehicle.id}`), pageWidth - margin, 21.6, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...RGB.inkSubtle);
  doc.text(sanitizePdfText(`Issued: ${issuedDate}`), pageWidth - margin, 26.2, {
    align: 'right',
  });

  // Header divider
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.35);
  doc.line(margin, 33, pageWidth - margin, 33);

  // Vehicle Title & Status Row
  let y = 39;

  // Status badge
  const statusStyle: {
    bg: readonly [number, number, number];
    fg: readonly [number, number, number];
  } =
    status === 'Sold'
      ? { bg: RGB.crimsonSoft, fg: RGB.crimson }
      : status === 'Confirmed'
      ? { bg: RGB.navy, fg: RGB.white }
      : status === 'Reserved'
      ? { bg: RGB.goldSoft, fg: RGB.goldInk }
      : { bg: RGB.emeraldSoft, fg: RGB.emerald };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  const statusText = holdSummary.statusLabel;
  const statusW = doc.getTextWidth(statusText) + 6;
  doc.setFillColor(statusStyle.bg[0], statusStyle.bg[1], statusStyle.bg[2]);
  doc.roundedRect(margin, y - 3.5, statusW, 5, 1.2, 1.2, 'F');
  doc.setTextColor(statusStyle.fg[0], statusStyle.fg[1], statusStyle.fg[2]);
  doc.text(statusText, margin + statusW / 2, y, { align: 'center' });

  // Category & yard subtle label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...RGB.inkMuted);
  doc.text(
    sanitizePdfText(`${vehicle.category}  ·  ${vehicle.yard} Yard`),
    margin + statusW + 3.5,
    y
  );

  // Vehicle Title
  y += 7.4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...RGB.ink);
  const titleLines = doc.splitTextToSize(sanitizePdfText(vehicle.title), contentWidth) as string[];
  const visibleTitleLines = titleLines.slice(0, 2);
  doc.text(visibleTitleLines, margin, y);
  y += (visibleTitleLines.length - 1) * 6.5 + 4.8;

  // Yard Address line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(...RGB.inkMuted);
  doc.text(sanitizePdfText(`Location: ${vehicle.yardAddress}`), margin, y);

  // Hero Photo (left, exact 16:9 ratio) + Price & Hold Summary Card (right)
  y += 4.5;
  const heroHeight = 58;
  const photoW = 103;
  const gap = 4.5;
  const summaryW = contentWidth - photoW - gap; // 74.5mm
  const summaryX = margin + photoW + gap;

  // Vehicle Photo frame — exact uncropped photo centered cleanly with zero overlays
  doc.setFillColor(...RGB.surface);
  doc.rect(margin, y, photoW, heroHeight, 'F');
  if (photoAsset) {
    const fitted = fitContain(photoAsset.width, photoAsset.height, photoW - 1.5, heroHeight - 1.5);
    const imgX = margin + (photoW - fitted.width) / 2;
    const imgY = y + (heroHeight - fitted.height) / 2;
    doc.addImage(photoAsset.dataUrl, photoAsset.format, imgX, imgY, fitted.width, fitted.height);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...RGB.inkSubtle);
    doc.text(sanitizePdfText(vehicle.title), margin + photoW / 2, y + heroHeight / 2, {
      align: 'center',
    });
  }
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.35);
  doc.rect(margin, y, photoW, heroHeight);

  // Right-side Price & Hold Summary Card
  doc.setFillColor(...RGB.surface);
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.35);
  doc.rect(summaryX, y, summaryW, heroHeight, 'FD');

  // Top navy price header inside card with thin gold underline
  doc.setFillColor(...RGB.navy);
  doc.rect(summaryX, y, summaryW, 17, 'F');
  doc.setFillColor(...RGB.gold);
  doc.rect(summaryX, y + 16.2, summaryW, 0.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.4);
  doc.setTextColor(...RGB.gold);
  doc.text('ASKING PRICE', summaryX + 5, y + 5.6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...RGB.white);
  doc.text(sanitizePdfText(holdSummary.priceFormatted), summaryX + 5, y + 12.6);

  const summaryItems = [
    { label: '10% Hold Deposit', value: holdSummary.depositFormatted },
    { label: 'Est. Balance', value: holdSummary.balanceFormatted },
    { label: 'Online Hold', value: '48 Hours' },
    { label: 'Viewing Yard', value: `${vehicle.yard} Yard` },
    { label: 'Status', value: status },
  ];

  let sy = y + 23.4;
  summaryItems.forEach((item, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...RGB.inkSubtle);
    doc.text(sanitizePdfText(item.label), summaryX + 5, sy);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.9);
    doc.setTextColor(...RGB.ink);
    doc.text(sanitizePdfText(item.value), summaryX + summaryW - 5, sy, { align: 'right' });

    if (idx < summaryItems.length - 1) {
      doc.setDrawColor(...RGB.border);
      doc.setLineWidth(0.2);
      doc.line(summaryX + 5, sy + 2.4, summaryX + summaryW - 5, sy + 2.4);
    }
    sy += 7.0;
  });

  // Overview Description
  y += heroHeight + 7.5;
  drawSectionHeading(doc, 'Vehicle Overview', margin, y);
  y += 5.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(...RGB.inkMuted);
  const descLines = doc.splitTextToSize(
    sanitizePdfText(vehicle.description),
    contentWidth
  ) as string[];
  const visibleDescLines = descLines.slice(0, 3);
  doc.text(visibleDescLines, margin, y);
  y += visibleDescLines.length * 4.0 + 4.8;

  // Specifications Table (2-column pairs, 5 rows)
  drawSectionHeading(doc, 'Specifications', margin, y);
  y += 4.2;
  const colW = contentWidth / 2;
  const rowH = 6.8;
  const pairs = Math.ceil(specRows.length / 2);

  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.3);

  for (let r = 0; r < pairs; r++) {
    const rowY = y + r * rowH;
    const rowBg = r % 2 === 0 ? RGB.surfaceAlt : RGB.white;
    doc.setFillColor(rowBg[0], rowBg[1], rowBg[2]);
    doc.rect(margin, rowY, contentWidth, rowH, 'F');

    const leftItem = specRows[r * 2];
    const rightItem = specRows[r * 2 + 1];

    if (leftItem) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...RGB.inkSubtle);
      doc.text(sanitizePdfText(leftItem.label), margin + 3.5, rowY + 4.6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...RGB.ink);
      doc.text(sanitizePdfText(leftItem.value), margin + colW - 4, rowY + 4.6, {
        align: 'right',
      });
    }

    if (rightItem) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...RGB.inkSubtle);
      doc.text(sanitizePdfText(rightItem.label), margin + colW + 4, rowY + 4.6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...RGB.ink);
      doc.text(sanitizePdfText(rightItem.value), margin + contentWidth - 3.5, rowY + 4.6, {
        align: 'right',
      });
    }

    doc.setDrawColor(...RGB.border);
    doc.setLineWidth(0.2);
    doc.line(margin, rowY + rowH, margin + contentWidth, rowY + rowH);
  }

  // Outer border & center divider for specs table
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, contentWidth, pairs * rowH);
  doc.line(margin + colW, y, margin + colW, y + pairs * rowH);

  y += pairs * rowH + 7;

  // Inspection Highlights & Verified Documentation (side-by-side cards)
  const cardGap = 4.5;
  const cardW = (contentWidth - cardGap) / 2; // 88.75mm
  const innerW = cardW - 12.5;

  const inspectLines = vehicle.inspectionHighlights.map((item) =>
    doc.splitTextToSize(sanitizePdfText(item), innerW) as string[]
  );
  const docLines = vehicle.documents.map((item) =>
    doc.splitTextToSize(sanitizePdfText(item), innerW) as string[]
  );

  const inspectHeight =
    13 + inspectLines.reduce((sum, lines) => sum + lines.length * 3.5 + 1.9, 0) + 2.5;
  const docHeight =
    13 + docLines.reduce((sum, lines) => sum + lines.length * 3.5 + 1.9, 0) + 2.5;
  const cardsH = Math.max(36, inspectHeight, docHeight);

  // Left card: 140-Point Inspection
  doc.setFillColor(...RGB.surfaceAlt);
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, cardW, cardsH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...RGB.emerald);
  doc.text('140-POINT INSPECTION HIGHLIGHTS', margin + 4.5, y + 6.0);
  doc.setDrawColor(...RGB.border);
  doc.line(margin + 4.5, y + 8.0, margin + cardW - 4.5, y + 8.0);

  let iy = y + 12.8;
  inspectLines.forEach((lines) => {
    drawCheckCircle(doc, margin + 6.2, iy - 0.9, RGB.emerald);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    doc.setTextColor(...RGB.ink);
    doc.text(lines, margin + 9.5, iy);
    iy += lines.length * 3.5 + 1.9;
  });

  // Right card: Verified Documentation
  const rightCardX = margin + cardW + cardGap;
  doc.setFillColor(...RGB.surfaceAlt);
  doc.setDrawColor(...RGB.border);
  doc.setLineWidth(0.3);
  doc.rect(rightCardX, y, cardW, cardsH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...RGB.navy);
  doc.text('VERIFIED DOCUMENTATION', rightCardX + 4.5, y + 6.0);
  doc.setDrawColor(...RGB.border);
  doc.line(rightCardX + 4.5, y + 8.0, rightCardX + cardW - 4.5, y + 8.0);

  let dy = y + 12.8;
  docLines.forEach((lines) => {
    drawCheckCircle(doc, rightCardX + 6.2, dy - 0.9, RGB.navy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    doc.setTextColor(...RGB.ink);
    doc.text(lines, rightCardX + 9.5, dy);
    dy += lines.length * 3.5 + 1.9;
  });

  // Contact Details Banner — anchored neatly near bottom of Page 1
  const contactH = 38;
  const minContactY = y + cardsH + 6;
  let contactY = Math.max(minContactY, pageHeight - 13 - contactH);

  // Only spill to page 2 if a vehicle has unusually huge custom inspection lists
  if (contactY + contactH > pageHeight - 9.5) {
    doc.addPage();
    contactY = margin + 4;
  }

  doc.setFillColor(...RGB.navy);
  doc.rect(margin, contactY, contentWidth, contactH, 'F');
  doc.setFillColor(...RGB.gold);
  doc.rect(margin, contactY, contentWidth, 1.8, 'F');

  // Left column of contact block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...RGB.gold);
  doc.text('READY TO INSPECT, RESERVE OR REQUEST A WALKAROUND?', margin + 6, contactY + 8.4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...RGB.white);
  doc.text(sanitizePdfText(`Contact ${COMPANY_CONTACT.shortName}`), margin + 6, contactY + 14.6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...RGB.whiteSoft);
  doc.text(
    sanitizePdfText(`Flagship: ${COMPANY_CONTACT.flagshipAddress}`),
    margin + 6,
    contactY + 21.0
  );
  doc.text(
    sanitizePdfText(`Viewing Yard: ${vehicle.yardAddress}`),
    margin + 6,
    contactY + 26.0
  );
  doc.text(
    sanitizePdfText(`Hours: ${COMPANY_CONTACT.hours}   ·   ${COMPANY_CONTACT.yardsSummary}`),
    margin + 6,
    contactY + 31.2
  );

  // Divider inside contact block
  const dividerX = margin + 104;
  doc.setDrawColor(60, 88, 128);
  doc.setLineWidth(0.3);
  doc.line(dividerX, contactY + 7, dividerX, contactY + contactH - 6);

  // Right column of contact block (clickable links!)
  const linkX = dividerX + 6;
  let ly = contactY + 10.6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...RGB.gold);
  doc.text('CALL / SALES DESK', linkX, ly);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...RGB.white);
  doc.textWithLink(COMPANY_CONTACT.phoneDisplay, linkX, ly + 4.4, {
    url: COMPANY_CONTACT.phoneHref,
  });

  ly += 10.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...RGB.gold);
  doc.text('WHATSAPP', linkX, ly);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...RGB.white);
  doc.textWithLink(`Chat about ${vehicle.id} (${COMPANY_CONTACT.phoneDisplay})`, linkX, ly + 4.2, {
    url: whatsappUrl,
  });

  ly += 10.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...RGB.gold);
  doc.text('EMAIL', linkX, ly);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...RGB.white);
  doc.textWithLink(COMPANY_CONTACT.email, linkX, ly + 4.0, {
    url: COMPANY_CONTACT.emailHref,
  });

  // Footer line below contact block
  const footerY = pageHeight - 7.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(...RGB.inkSubtle);
  doc.text(
    sanitizePdfText(`${COMPANY_CONTACT.copyright}  ·  ${COMPANY_CONTACT.dealerBadge}`),
    margin,
    footerY
  );

  if (listingUrl && /^https?:\/\//i.test(listingUrl)) {
    doc.textWithLink('View online listing', pageWidth - margin, footerY, {
      align: 'right',
      url: listingUrl,
    });
  } else {
    doc.text(
      sanitizePdfText(`Prices subject to availability · Generated ${issuedDate}`),
      pageWidth - margin,
      footerY,
      { align: 'right' }
    );
  }

  // Optional Photo Gallery pages when additional vehicle photos exist
  if (galleryItems.length > 0) {
    const perPage = 4; // 2 columns x 2 rows per page for crisp large uncropped photos
    const totalPhotos = 1 + galleryItems.length;
    const cellGap = 6;
    const cellW = (contentWidth - cellGap) / 2;
    const cellH = 104;
    const captionH = 7;

    for (let offset = 0; offset < galleryItems.length; offset += perPage) {
      const slice = galleryItems.slice(offset, offset + perPage);
      doc.addPage();

      // Top accent strip
      doc.setFillColor(...RGB.navy);
      doc.rect(0, 0, pageWidth - 62, 2.8, 'F');
      doc.setFillColor(...RGB.gold);
      doc.rect(pageWidth - 62, 0, 62, 2.8, 'F');

      // Gallery page header
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...RGB.navy);
      doc.text(sanitizePdfText(`PHOTO GALLERY - ${vehicle.id}`), margin, 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...RGB.inkMuted);
      doc.text(sanitizePdfText(vehicle.title), margin, 22);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...RGB.inkSubtle);
      doc.text(
        sanitizePdfText(`${COMPANY_CONTACT.shortName} · ${totalPhotos} Photos`),
        pageWidth - margin,
        16,
        { align: 'right' }
      );

      doc.setDrawColor(...RGB.border);
      doc.setLineWidth(0.35);
      doc.line(margin, 26, pageWidth - margin, 26);

      const gridTopY = 33;
      slice.forEach((item, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = margin + col * (cellW + cellGap);
        const cellY = gridTopY + row * (cellH + captionH + cellGap);

        doc.setFillColor(...RGB.surface);
        doc.rect(x, cellY, cellW, cellH, 'F');

        const fitted = fitContain(
          item.asset.width,
          item.asset.height,
          cellW - 2,
          cellH - 2
        );
        const imgX = x + (cellW - fitted.width) / 2;
        const imgY = cellY + (cellH - fitted.height) / 2;
        doc.addImage(item.asset.dataUrl, item.asset.format, imgX, imgY, fitted.width, fitted.height);

        doc.setDrawColor(...RGB.border);
        doc.setLineWidth(0.3);
        doc.rect(x, cellY, cellW, cellH);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...RGB.inkMuted);
        doc.text(
          sanitizePdfText(`Photo ${item.photoNumber} of ${totalPhotos} · ${vehicle.id}`),
          x,
          cellY + cellH + 4.8
        );
      });

      // Gallery page footer
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.9);
      doc.setTextColor(...RGB.inkSubtle);
      doc.text(
        sanitizePdfText(`${COMPANY_CONTACT.copyright}  ·  ${COMPANY_CONTACT.phoneDisplay}`),
        margin,
        footerY
      );
      doc.text(sanitizePdfText(`Generated ${issuedDate}`), pageWidth - margin, footerY, {
        align: 'right',
      });
    }
  }

  return {
    doc,
    filename: buildSpecSheetFilename(vehicle),
  };
}

export async function downloadVehicleSpecSheetPdf(
  options: GenerateSpecSheetOptions
): Promise<string> {
  const { doc, filename } = await createVehicleSpecSheetPdf(options);
  doc.save(filename);
  return filename;
}
