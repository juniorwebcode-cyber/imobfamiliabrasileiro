import { useState } from 'react';
import { OFFICIAL_LOGO_URL } from '../data/verifiedAudit';

/**
 * Official Família Brasileiro Imóveis emblem rendered with transparent background
 * preservation and a vector fallback if the external image cannot load.
 */
export function BrandMark({
  size = 44,
  className = '',
  alt = 'Logo Oficial Família Brasileiro Imóveis',
}: {
  size?: number;
  className?: string;
  alt?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!failed) {
    return (
      <img
        src={OFFICIAL_LOGO_URL}
        alt={alt}
        width={size}
        height={size}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        style={{ height: size, width: 'auto' }}
        className={`object-contain bg-transparent shrink-0 select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.22)] ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle cx="32" cy="32" r="30.5" fill="#0C0D10" stroke="#C8A24B" strokeWidth="1.5" />
      <path
        d="M14 28L32 13L50 28"
        stroke="#DFB960"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M41 16V20.5" stroke="#DFB960" strokeWidth="2.4" strokeLinecap="round" />
      <text
        x="32"
        y="40"
        textAnchor="middle"
        fill="#DFB960"
        fontFamily="Cormorant Garamond, Georgia, serif"
        fontWeight="700"
        fontSize="19"
        letterSpacing="1"
      >
        FB
      </text>
      <path d="M18 47H46" stroke="#C8A24B" strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  );
}
