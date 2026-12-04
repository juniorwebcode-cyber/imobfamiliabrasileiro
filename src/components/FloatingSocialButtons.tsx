import { OFFICIAL_INSTAGRAM_URL } from '../data/verifiedAudit';

interface FloatingSocialButtonsProps {
  whatsappUrl: string;
}

/**
 * Floating official Instagram and WhatsApp action buttons anchored on the bottom-right.
 */
export function FloatingSocialButtons({ whatsappUrl }: FloatingSocialButtonsProps) {
  return (
    <div
      className="fixed bottom-5 right-5 z-40 flex flex-col gap-3"
      aria-label="Canais oficiais"
    >
      {/* Official Instagram Glyph Button */}
      <a
        href={OFFICIAL_INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Abrir Instagram oficial @vemcombrasileiro"
        title="Instagram @vemcombrasileiro"
        className="group relative w-12 h-12 rounded-full flex items-center justify-center shadow-[0_10px_28px_-6px_rgba(225,48,108,0.55)] transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24B]"
        style={{
          background:
            'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)',
        }}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-6 h-6 text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      </a>

      {/* Official WhatsApp Glyph Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Abrir WhatsApp oficial (11) 94224-0946"
        title="WhatsApp Família Brasileiro"
        className="group relative w-12 h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-[0_10px_28px_-6px_rgba(37,211,102,0.55)] transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24B]"
      >
        <svg
          viewBox="0 0 32 32"
          className="w-6 h-6 fill-current"
          aria-hidden="true"
        >
          <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.256.592 4.46 1.716 6.404L3.1 28.9l6.652-1.744a12.74 12.74 0 0 0 6.252 1.644h.004c7.06 0 12.8-5.74 12.8-12.8 0-3.42-1.332-6.636-3.752-9.052A12.716 12.716 0 0 0 16.004 3.2Zm7.46 18.216c-.316.892-1.844 1.704-2.556 1.808-.652.096-1.48.136-2.388-.152-.552-.176-1.26-.408-2.164-.8-3.808-1.644-6.292-5.48-6.484-5.736-.188-.252-1.548-2.06-1.548-3.932 0-1.872.98-2.792 1.328-3.172.348-.38.76-.476 1.012-.476.252 0 .504.004.724.012.232.012.544-.088.852.652.316.76 1.072 2.62 1.168 2.812.096.188.16.408.032.66-.128.252-.192.408-.38.628-.188.22-.396.492-.568.66-.188.188-.384.392-.164.768.22.38.98 1.616 2.104 2.616 1.448 1.292 2.668 1.692 3.048 1.88.38.188.6.156.82-.096.22-.252.948-1.104 1.2-1.484.252-.38.504-.316.852-.188.348.128 2.212 1.044 2.592 1.232.38.188.632.284.724.444.092.156.092.904-.224 1.796Z" />
        </svg>
      </a>
    </div>
  );
}
