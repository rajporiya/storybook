import QRCode from 'qrcode';

/** QR as an SVG string (vector, crisp at any size, safe to inline or save as an image). */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
}

/** QR as a PNG data URL (used by admin/download buttons and the dashboard). */
export async function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, { margin: 1, width: 512, errorCorrectionLevel: 'M' });
}

export type QrMatrix = { size: number; data: Uint8Array };

/** QR module matrix for drawing directly into the dependency-free PDF writer. */
export function qrMatrix(text: string): QrMatrix {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  return { size, data: qr.modules.data as unknown as Uint8Array };
}
