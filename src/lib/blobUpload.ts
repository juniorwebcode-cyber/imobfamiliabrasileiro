import { upload } from '@vercel/blob/client';

export interface UploadedBlobResult {
  url: string;
  originalName: string;
  mediaType: 'image' | 'video';
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);

const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

function sanitizeFileSegment(raw: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120) || 'arquivo'
  );
}

async function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo do dispositivo.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadFileToVercelBlob(
  file: File,
  opts: {
    token: string;
    category: string;
    registerInGallery?: boolean;
    galleryTitle?: string;
    galleryCategoryLabel?: string;
    onProgress?: (percentage: number) => void;
  }
): Promise<UploadedBlobResult> {
  const isImage = ALLOWED_IMAGE_MIMES.has(file.type);
  const isVideo = ALLOWED_VIDEO_MIMES.has(file.type);
  if (!isImage && !isVideo) {
    throw new Error(
      `Formato "${file.type || file.name}" não suportado. Utilize JPG, PNG, WEBP, AVIF, MP4, WEBM ou MOV.`
    );
  }
  if (file.size > 50 * 1024 * 1024) {
    throw new Error(`O arquivo "${file.name}" ultrapassa o limite máximo de 50 MB.`);
  }

  const safeCategory = sanitizeFileSegment(opts.category.toLowerCase());
  const safeName = sanitizeFileSegment(file.name);
  const pathname = `vemcombrasileiro/${safeCategory}/${Date.now()}-${safeName}`;
  const mediaType: 'image' | 'video' = isVideo ? 'video' : 'image';

  let uploadedUrl = '';

  // 1) Primary path: Direct Browser-to-Vercel-Blob client upload (supports up to 50MB photos & videos)
  try {
    opts.onProgress?.(5);
    const blob = await upload(pathname, file, {
      access: 'public',
      handleUploadUrl: '/api/blob/handle-upload',
      headers: {
        Authorization: `Bearer ${opts.token}`,
      },
      contentType: file.type,
      multipart: file.size > 4 * 1024 * 1024,
      clientPayload: safeCategory,
      onUploadProgress: ({ percentage }) => {
        opts.onProgress?.(Math.min(99, Math.max(5, Math.round(percentage))));
      },
    });
    uploadedUrl = blob.url;
  } catch (clientErr) {
    const msg = clientErr instanceof Error ? clientErr.message : String(clientErr);
    if (msg.includes('MISSING_BLOB_TOKEN') || msg.includes('BLOB_READ_WRITE_TOKEN')) {
      throw new Error(
        'Configure a variável BLOB_READ_WRITE_TOKEN no Vercel Storage para ativar os envios do dispositivo.'
      );
    }
    if (msg.includes('UNAUTHORIZED') || msg.includes('401')) {
      throw new Error('Sessão expirada. Faça login novamente para enviar arquivos.');
    }

    // 2) Check server blob configuration before falling back or failing large files
    try {
      const statusRes = await fetch('/api/blob/status', {
        headers: { Authorization: `Bearer ${opts.token}` },
      });
      if (statusRes.ok) {
        const statusJson = (await statusRes.json()) as { configured?: boolean; message?: string };
        if (statusJson.configured === false) {
          throw new Error(
            statusJson.message ||
              'Conecte o Vercel Blob Storage ao projeto (BLOB_READ_WRITE_TOKEN) para ativar envios do dispositivo.'
          );
        }
      }
    } catch (statusErr) {
      if (
        statusErr instanceof Error &&
        (statusErr.message.includes('BLOB_READ_WRITE_TOKEN') ||
          statusErr.message.includes('Conecte o Vercel Blob'))
      ) {
        throw statusErr;
      }
    }

    // 3) Fallback path: Server-proxied Vercel Blob put() for files up to 8MB
    if (file.size > 8 * 1024 * 1024) {
      throw new Error(msg || 'Falha ao enviar arquivo grande diretamente para o Vercel Blob.');
    }

    opts.onProgress?.(35);
    const base64Data = await readFileAsBase64(file);
    const res = await fetch('/api/blob/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.token}`,
      },
      body: JSON.stringify({
        fileName: safeName,
        mimeType: file.type,
        category: safeCategory,
        base64Data,
      }),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      url?: string;
      message?: string;
      error?: string;
    };
    if (!res.ok || !json.url) {
      throw new Error(json.message || 'Falha no envio para o Vercel Blob Storage.');
    }
    uploadedUrl = json.url;
  }

  opts.onProgress?.(100);

  if (opts.registerInGallery === true && uploadedUrl) {
    try {
      await fetch('/api/admin/galleries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${opts.token}`,
        },
        body: JSON.stringify({
          title: (opts.galleryTitle || file.name.replace(/\.[^.]+$/, '')).slice(0, 140),
          category: opts.galleryCategoryLabel || 'Imóveis',
          mediaType,
          url: uploadedUrl,
          originalName: file.name,
          origin: 'vercel_blob',
        }),
      });
    } catch {
      // Gallery registration is secondary to returning the uploaded Blob URL
    }
  }

  return {
    url: uploadedUrl,
    originalName: file.name,
    mediaType,
  };
}
