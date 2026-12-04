import { useEffect, useMemo, useState } from 'react';
import { OFFICIAL_LOGO_URL } from '../data/verifiedAudit';
import type { PropertyListing } from '../types/domain';
import { BrandMark } from './BrandMark';

export const PROPERTY_TYPE_LABELS: Record<PropertyListing['propertyType'], string> = {
  casa_condominio: 'Casa em Condomínio',
  casa_terrea: 'Casa Térrea',
  sobrado: 'Sobrado',
  apartamento: 'Apartamento',
  terreno: 'Terreno / Lote',
  chacara: 'Chácara / Sítio',
  comercial: 'Comercial / Galpão',
  outro: 'Oportunidade',
};

interface PropertyImageProps {
  prop: PropertyListing;
  srcOverride?: string;
  className?: string;
  watermarkMode?: 'card' | 'detail' | 'thumb' | 'none';
  fetchPriority?: 'high' | 'low' | 'auto';
}

/**
 * Resilient property photo renderer with automatic transparent official logo
 * watermarking on every listing photograph (including full album images).
 */
export function PropertyImage({
  prop,
  srcOverride,
  className = 'w-full h-full object-cover',
  watermarkMode = 'card',
  fetchPriority = 'auto',
}: PropertyImageProps) {
  const candidates = useMemo(() => {
    const list: string[] = [];
    if (srcOverride) list.push(srcOverride);
    if (prop.imageUrl && !list.includes(prop.imageUrl)) list.push(prop.imageUrl);
    if (prop.miniImageUrl && !list.includes(prop.miniImageUrl)) list.push(prop.miniImageUrl);
    return list;
  }, [srcOverride, prop.imageUrl, prop.miniImageUrl]);

  const [attempt, setAttempt] = useState(0);
  const [watermarkFailed, setWatermarkFailed] = useState(false);

  useEffect(() => {
    setAttempt(0);
  }, [prop.id, srcOverride, prop.imageUrl, prop.miniImageUrl]);

  const activeSrc = candidates[attempt];

  if (!activeSrc) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0A0B0E] text-[#FAF9F6] p-6 text-center relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(200,162,75,0.22),transparent_60%)]"
        />
        <BrandMark size={watermarkMode === 'thumb' ? 28 : 54} className="mb-2 relative z-10" />
        {prop.code && watermarkMode !== 'thumb' && (
          <span className="text-[11px] font-mono text-[#DFB960] mb-1 relative z-10 tabular-nums">
            Cód. {prop.code}
          </span>
        )}
        {watermarkMode !== 'thumb' && (
          <span className="font-display text-lg leading-snug text-white line-clamp-2 relative z-10">
            {prop.title}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <img
        src={activeSrc}
        alt={prop.title}
        loading={fetchPriority === 'high' ? 'eager' : 'lazy'}
        fetchPriority={fetchPriority}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setAttempt((prev) => prev + 1)}
        className={className}
      />

      {watermarkMode !== 'none' && !watermarkFailed && (
        <>
          {/* Subtle centered transparent emblem protection */}
          {watermarkMode !== 'thumb' && (
            <img
              src={OFFICIAL_LOGO_URL}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setWatermarkFailed(true)}
              className={`pointer-events-none select-none bg-transparent object-contain absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${
                watermarkMode === 'detail'
                  ? 'h-28 sm:h-36 w-auto opacity-[0.16]'
                  : 'h-16 sm:h-20 w-auto opacity-[0.14]'
              }`}
            />
          )}

          {/* Crisp bottom-right official transparent crest */}
          <img
            src={OFFICIAL_LOGO_URL}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setWatermarkFailed(true)}
            className={`pointer-events-none select-none bg-transparent object-contain absolute drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
              watermarkMode === 'detail'
                ? 'bottom-3.5 right-3.5 h-14 sm:h-20 w-auto opacity-90'
                : watermarkMode === 'thumb'
                  ? 'bottom-1 right-1 h-5 w-auto opacity-85'
                  : 'bottom-2.5 right-2.5 h-10 sm:h-12 w-auto opacity-90'
            }`}
          />
        </>
      )}
    </div>
  );
}
