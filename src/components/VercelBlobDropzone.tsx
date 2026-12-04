import { CheckCircle2, FolderOpen, Loader2, Upload, XCircle } from 'lucide-react';
import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { uploadFileToVercelBlob, type UploadedBlobResult } from '../lib/blobUpload';

interface QueueItem {
  id: string;
  name: string;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

interface VercelBlobDropzoneProps {
  token: string;
  category: string;
  galleryCategoryLabel?: string;
  titlePrefix?: string;
  accept?: string;
  multiple?: boolean;
  compact?: boolean;
  blobConfigured: boolean;
  buttonLabel?: string;
  helperText?: string;
  registerInGallery?: boolean;
  onUploaded: (results: UploadedBlobResult[]) => void;
  onOpenLibrary?: () => void;
}

export function VercelBlobDropzone({
  token,
  category,
  galleryCategoryLabel = 'Imóveis',
  titlePrefix,
  accept = 'image/jpeg,image/png,image/webp,image/avif,image/gif',
  multiple = false,
  compact = false,
  blobConfigured,
  buttonLabel = 'Enviar do dispositivo',
  helperText,
  registerInGallery = false,
  onUploaded,
  onOpenLibrary,
}: VercelBlobDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [busy, setBusy] = useState(false);

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const selected = multiple ? files : [files[0]];
    setBusy(true);

    const initialQueue: QueueItem[] = selected.map((f, idx) => ({
      id: `${Date.now()}-${idx}-${f.name}`,
      name: f.name,
      progress: 0,
      status: 'uploading',
    }));
    setQueue(initialQueue);

    const results: UploadedBlobResult[] = [];

    for (let i = 0; i < selected.length; i += 1) {
      const file = selected[i];
      const itemId = initialQueue[i].id;

      try {
        const uploaded = await uploadFileToVercelBlob(file, {
          token,
          category,
          registerInGallery,
          galleryTitle: titlePrefix
            ? `${titlePrefix} — ${file.name.replace(/\.[^.]+$/, '')}`
            : undefined,
          galleryCategoryLabel,
          onProgress: (pct) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === itemId ? { ...q, progress: pct } : q))
            );
          },
        });
        results.push(uploaded);
        setQueue((prev) =>
          prev.map((q) => (q.id === itemId ? { ...q, progress: 100, status: 'done' } : q))
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro no envio.';
        setQueue((prev) =>
          prev.map((q) =>
            q.id === itemId ? { ...q, status: 'error', error: message } : q
          )
        );
      }
    }

    setBusy(false);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    if (results.length > 0) {
      onUploaded(results);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (busy) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-2.5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed transition-colors ${
          compact ? 'p-3.5' : 'p-5'
        } ${
          dragging
            ? 'border-[#C8A24B] bg-amber-50/70'
            : 'border-neutral-300 bg-[#F8F6F1] hover:border-neutral-400'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#0A0B0E] flex items-center gap-2">
              <Upload className="w-3.5 h-3.5 text-[#9A7422] shrink-0" />
              <span className="truncate">
                {multiple
                  ? 'Arraste e solte ou selecione múltiplas mídias do dispositivo'
                  : 'Arraste e solte ou selecione um arquivo do dispositivo'}
              </span>
            </p>
            <p className="text-[11px] text-neutral-500">
              {helperText ||
                (blobConfigured
                  ? 'Vercel Blob conectado automaticamente — envie direto do celular ou computador.'
                  : 'Conecte o Vercel Blob Storage na Vercel (Storage → Connect Project) para ativar envios sem configuração manual.')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-neutral-300 bg-white text-xs font-medium text-[#0A0B0E] hover:border-[#0A0B0E] transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#9A7422]" />
                Acervo Blob
              </button>
            )}
            <label
              htmlFor={inputId}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold cursor-pointer hover:bg-neutral-800 transition-colors ${
                busy ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-[#DFB960]" />
              )}
              {busy ? 'Enviando...' : buttonLabel}
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                accept={accept}
                multiple={multiple}
                onChange={handleFileInput}
                disabled={busy}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {queue.length > 0 && (
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {queue.map((item) => (
            <div
              key={item.id}
              className="px-3 py-2 rounded-xl bg-white border border-neutral-200 text-xs flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#0A0B0E] truncate">{item.name}</span>
                  {item.status === 'uploading' && (
                    <span className="font-mono text-[11px] text-[#9A7422] tabular-nums shrink-0">
                      {item.progress}%
                    </span>
                  )}
                  {item.status === 'done' && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Vercel Blob
                    </span>
                  )}
                  {item.status === 'error' && (
                    <span className="inline-flex items-center gap-1 text-red-700 font-medium shrink-0">
                      <XCircle className="w-3.5 h-3.5" />
                      Falha
                    </span>
                  )}
                </div>
                {item.status === 'uploading' && (
                  <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                    <div
                      className="h-full bg-[#C8A24B] transition-all duration-150"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}
                {item.error && <p className="text-[11px] text-red-700">{item.error}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
