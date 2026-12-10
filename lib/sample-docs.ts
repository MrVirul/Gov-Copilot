export interface EncodedFile {
  base64Data: string;
  mimeType: string;
  fileName: string;
  previewUrl: string;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_IMAGE_DIMENSION = 1280;
const COMPRESS_THRESHOLD_BYTES = 180 * 1024; // Only compress images larger than ~180 KB

async function compressImageDataUrl(
  dataUrl: string,
  originalSize: number
): Promise<{ dataUrl: string; mimeType: string } | null> {
  if (typeof document === 'undefined' || originalSize <= COMPRESS_THRESHOLD_BYTES) {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(
          1,
          MAX_IMAGE_DIMENSION / Math.max(img.width, img.height)
        );
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(
          compressed.length < dataUrl.length
            ? { dataUrl: compressed, mimeType: 'image/jpeg' }
            : null
        );
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function encodeUploadedFile(file: File): Promise<EncodedFile> {
  if (file.size === 0) {
    throw new Error('The selected file is empty. Please choose another file.');
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File is larger than 10 MB. Please upload a smaller image or PDF.');
  }

  const allowedTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, WebP image, or PDF document.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.includes(',')) {
        reject(new Error('Could not read file contents.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });

  let finalDataUrl = rawDataUrl;
  let finalMimeType = file.type;

  if (file.type.startsWith('image/')) {
    const compressed = await compressImageDataUrl(rawDataUrl, file.size);
    if (compressed) {
      finalDataUrl = compressed.dataUrl;
      finalMimeType = compressed.mimeType;
    }
  }

  const commaIndex = finalDataUrl.indexOf(',');
  const base64Data = finalDataUrl.slice(commaIndex + 1);

  return {
    base64Data,
    mimeType: finalMimeType,
    fileName: file.name,
    previewUrl: finalMimeType.startsWith('image/') ? finalDataUrl : '',
  };
}

/**
 * Generates an in-memory PNG image via HTML5 Canvas so testers without personal
 * Sri Lankan ID photos on hand can still run real multimodal Gemini verification.
 */
export function generateSampleDocumentImage(
  kind: 'ceb-bill' | 'blurry-birth-cert' | 'studio-receipt'
): EncodedFile {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 520;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Canvas not supported in this browser.');
  }

  if (kind === 'ceb-bill') {
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header band
    ctx.fillStyle = '#7C1D1D';
    ctx.fillRect(0, 0, canvas.width, 82);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('CEYLON ELECTRICITY BOARD (CEB)', 32, 42);
    ctx.font = '15px sans-serif';
    ctx.fillText('MONTHLY ELECTRICITY STATEMENT — WESTERN PROVINCE SOUTH', 32, 66);

    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('ACCOUNT NO: 0419-8824-11', 32, 128);
    ctx.fillText('BILLING MONTH: NOVEMBER 2026', 420, 128);

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(32, 148);
    ctx.lineTo(728, 148);
    ctx.stroke();

    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('CONSUMER NAME & PREMISES ADDRESS:', 32, 186);
    ctx.font = '18px sans-serif';
    ctx.fillText('K. M. PRADEEP SENANAYAKE', 32, 220);
    ctx.fillText('No. 42/B, Temple Road, Maharagama', 32, 250);
    ctx.fillText('Colombo District — GN Division 528A', 32, 280);

    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(32, 315, 696, 110);
    ctx.fillStyle = '#0F172A';
    ctx.font = '16px monospace';
    ctx.fillText('PREVIOUS READING : 14,220 kWh', 52, 352);
    ctx.fillText('CURRENT READING  : 14,348 kWh (128 Units)', 52, 382);
    ctx.font = 'bold 18px monospace';
    ctx.fillText('TOTAL AMOUNT DUE : LKR 4,890.00   |   PAID ON TIME', 52, 412);

    ctx.fillStyle = '#64748B';
    ctx.font = '13px sans-serif';
    ctx.fillText('Sample utility statement generated in-browser for Gov-Copilot testing.', 32, 488);

    const dataUrl = canvas.toDataURL('image/png');
    return {
      base64Data: dataUrl.split(',')[1],
      mimeType: 'image/png',
      fileName: 'sample-ceb-utility-bill.png',
      previewUrl: dataUrl,
    };
  }

  if (kind === 'studio-receipt') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#0F2942';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 720, 480);

    ctx.fillStyle = '#0F2942';
    ctx.fillRect(20, 20, 720, 76);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('AUTHORISED PHOTO STUDIO ACKNOWLEDGEMENT SLIP', 44, 56);
    ctx.font = '14px sans-serif';
    ctx.fillText('ICAO Compliant Digital Photograph — Dept. of Immigration / DRP Online Upload', 44, 80);

    // Portrait placeholder frame
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(48, 126, 150, 190);
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(123, 192, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(123, 290, 56, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('STUDIO REG NO : LK-DIE-4082', 230, 152);
    ctx.fillText('RECEIPT REF   : 2026-11-904821-CM', 230, 186);
    ctx.font = '17px sans-serif';
    ctx.fillText('Applicant NIC : 199524801234', 230, 224);
    ctx.fillText('Captured Date : 2026-12-02 (Valid 6 Months)', 230, 256);
    ctx.fillText('Background    : Plain White / ICAO Passed', 230, 288);

    // Barcode lines
    ctx.fillStyle = '#0F172A';
    for (let x = 230; x < 680; x += 6) {
      const w = (x * 7) % 4 === 0 ? 3 : 1.5;
      ctx.fillRect(x, 336, w, 58);
    }
    ctx.font = '14px monospace';
    ctx.fillText('*202611904821CM-ICAO-VERIFIED*', 320, 416);

    ctx.fillStyle = '#15803D';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('OFFICIAL STUDIO SEAL: LANKA DIGITAL PHOTO STUDIO — COLOMBO 07', 48, 466);

    const dataUrl = canvas.toDataURL('image/png');
    return {
      base64Data: dataUrl.split(',')[1],
      mimeType: 'image/png',
      fileName: 'sample-icao-studio-receipt.png',
      previewUrl: dataUrl,
    };
  }

  // Intentionally blurry / faded sample birth certificate to demonstrate NEEDS_ATTENTION feedback
  ctx.fillStyle = '#F5F0E1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.filter = 'blur(3.6px)';
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 24px serif';
  ctx.fillText('CERTIFICATE OF BIRTH — SRI LANKA', 150, 74);
  ctx.font = '16px serif';
  ctx.fillText('Registration Division: Colombo North', 64, 140);
  ctx.fillText('Date & Place of Birth: 14 / 08 / 1995  —  General Hospital', 64, 182);
  ctx.fillText('Name: K. M. Pradeep Senanayake', 64, 224);
  ctx.fillText('Father Name: K. M. Bandula Senanayake', 64, 266);
  ctx.fillText('Mother Name: R. D. Kusuma Perera', 64, 308);
  ctx.fillText('Registrar Signature: [Faded / Partially Cropped]', 64, 384);
  ctx.strokeStyle = '#94A3B8';
  ctx.strokeRect(36, 34, 688, 440);
  ctx.filter = 'none';

  // Simulate harsh camera glare across bottom right
  const grad = ctx.createRadialGradient(580, 390, 20, 580, 390, 220);
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/png');
  return {
    base64Data: dataUrl.split(',')[1],
    mimeType: 'image/png',
    fileName: 'sample-blurry-birth-certificate.png',
    previewUrl: dataUrl,
  };
}
