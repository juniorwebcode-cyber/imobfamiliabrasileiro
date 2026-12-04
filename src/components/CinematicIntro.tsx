import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { OFFICIAL_LOGO_URL } from '../data/verifiedAudit';

interface CinematicIntroProps {
  onComplete: () => void;
}

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const finish = () => {
      setVisible(false);
    };

    // 6250ms choreography + 750ms smooth exit fade = 7.00s exact total intro
    const timer = window.setTimeout(finish, 6250);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        finish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {visible && (
        <motion.div
          key="cinematic-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => setVisible(false)}
          role="region"
          aria-label="Abertura Vem Com Brasileiro"
          className="fixed inset-0 z-[80] bg-[#06070A] text-white flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer px-4 will-change-[opacity,transform]"
        >
          {/* Open Atmospheric Golden-Hour Horizon Glow (no boxes or circles) */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.84 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 will-change-[opacity,transform]"
            style={{
              background:
                'radial-gradient(ellipse 68% 44% at 50% 47%, rgba(212, 170, 78, 0.24) 0%, rgba(120, 88, 32, 0.08) 46%, rgba(6, 7, 10, 0) 78%)',
            }}
          />

          {/* Subtle Open Architectural Perspective Floor Grid */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.09 }}
            transition={{ duration: 2.0, delay: 0.3 }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[44vh]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(223,185,96,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(223,185,96,0.35) 1px, transparent 1px)',
              backgroundSize: '72px 48px',
              maskImage: 'radial-gradient(ellipse 75% 75% at 50% 45%, black 15%, transparent 80%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 75% 75% at 50% 45%, black 15%, transparent 80%)',
            }}
          />

          {/* Unboxed Large Architectural Development Silhouette + Live Elevation Drawing */}
          <div className="relative z-10 w-full max-w-[960px] flex flex-col items-center">
            <svg
              viewBox="0 0 1120 380"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="w-full h-auto max-h-[44vh] overflow-visible"
            >
              <defs>
                <linearGradient id="archGoldStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#9A7422" stopOpacity="0.25" />
                  <stop offset="22%" stopColor="#DFB960" stopOpacity="0.95" />
                  <stop offset="50%" stopColor="#FFF0C2" stopOpacity="1" />
                  <stop offset="78%" stopColor="#DFB960" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#9A7422" stopOpacity="0.25" />
                </linearGradient>

                <linearGradient id="warmInteriorLight" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFE196" stopOpacity="0.45" />
                  <stop offset="55%" stopColor="#C89232" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#1B160C" stopOpacity="0.06" />
                </linearGradient>

                <linearGradient id="poolShimmer" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#C8A24B" stopOpacity="0" />
                  <stop offset="35%" stopColor="#DFB960" stopOpacity="0.34" />
                  <stop offset="65%" stopColor="#FFF2CE" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#C8A24B" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* 0. Soft Distant Hill Horizon (Itupeva landscape silhouette) */}
              <motion.path
                d="M 20 265 Q 170 218, 330 246 T 690 238 T 1100 265"
                stroke="#DFB960"
                strokeOpacity="0.24"
                strokeWidth="1.2"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* Warm Illuminated Glass Interiors (blooming softly once elevation completes) */}
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1.6, delay: 2.5, ease: 'easeOut' }}
              >
                <polygon points="340,126 675,126 675,186 340,186" fill="url(#warmInteriorLight)" />
                <polygon points="285,196 765,196 765,268 285,268" fill="url(#warmInteriorLight)" />
                <polygon points="180,294 860,294 820,318 220,318" fill="url(#poolShimmer)" opacity="0.48" />
              </motion.g>

              {/* 1. Ground & Infinity Horizon Datum */}
              <motion.line
                x1="40"
                y1="276"
                x2="1080"
                y2="276"
                stroke="url(#archGoldStroke)"
                strokeWidth="1.6"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.8, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 2. Sweeping Upper Cantilever Roof Slab */}
              <motion.path
                d="M 215 122 L 735 122 L 758 134 L 245 134 Z"
                stroke="url(#archGoldStroke)"
                strokeWidth="2"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.75, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 3. Mezzanine Facade & Glass Mullions */}
              <motion.path
                d="M 332 134 L 332 190 M 445 134 L 445 190 M 560 134 L 560 190 M 678 134 L 678 190"
                stroke="#F3D992"
                strokeOpacity="0.85"
                strokeWidth="1.4"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.45, delay: 1.0, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 4. Wide Main Cantilever Deck & Pergola Extension */}
              <motion.path
                d="M 150 190 L 915 190 L 938 202 L 172 202 Z"
                stroke="url(#archGoldStroke)"
                strokeWidth="2.1"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.8, delay: 0.85, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 5. Main Living Glass Walls, Entry Portal & Structural Columns */}
              <motion.path
                d="M 278 202 L 278 276 M 415 202 L 415 276 M 540 202 L 540 276 M 665 202 L 665 276 M 775 202 L 775 276 M 880 202 L 880 276"
                stroke="#DFB960"
                strokeOpacity="0.9"
                strokeWidth="1.5"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.6, delay: 1.45, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 6. Grand Double-Height Entrance Canopy & Floating Steps */}
              <motion.path
                d="M 480 276 L 595 276 M 462 285 L 613 285 M 446 294 L 629 294"
                stroke="#FFE8AD"
                strokeOpacity="0.78"
                strokeWidth="1.4"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.3, delay: 1.85, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 7. Infinity Edge Pool & Landscape Reflection Lines */}
              <motion.path
                d="M 175 294 L 865 294 M 210 318 L 830 318 M 290 332 L 750 332"
                stroke="url(#archGoldStroke)"
                strokeOpacity="0.68"
                strokeWidth="1.2"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.6, delay: 1.9, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 8. Minimalist Architectural Cypress / Palm Silhouettes */}
              <motion.path
                d="M 118 276 L 118 206 M 102 224 Q 118 196 134 224 M 968 276 L 968 188 M 946 208 Q 968 176 990 208 M 1012 276 L 1012 214"
                stroke="#DFB960"
                strokeOpacity="0.55"
                strokeWidth="1.3"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.4, delay: 2.1, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>

            {/* Free-Floating Transparent Official Emblem & Kinetic Brand Typography (Zero Square/Circle) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.15, delay: 2.8, ease: [0.16, 1, 0.3, 1] }}
              className="-mt-4 sm:-mt-6 flex flex-col items-center text-center space-y-3.5 will-change-[opacity,transform]"
            >
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Família Brasileiro Imóveis"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className="w-20 sm:w-24 h-auto object-contain bg-transparent drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
              />

              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1.1, delay: 3.15, ease: [0.16, 1, 0.3, 1] }}
                className="w-36 sm:w-48 h-[1px] bg-gradient-to-r from-transparent via-[#DFB960] to-transparent"
              />

              <motion.h1
                initial={{ opacity: 0, letterSpacing: '0.32em' }}
                animate={{ opacity: 1, letterSpacing: '0.16em' }}
                transition={{ duration: 1.45, delay: 3.4, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-3xl sm:text-5xl lg:text-[3.5rem] font-bold uppercase text-white leading-none drop-shadow-sm"
              >
                VEM COM BRASILEIRO
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, delay: 4.15, ease: [0.16, 1, 0.3, 1] }}
                className="text-[11px] sm:text-xs uppercase tracking-[0.26em] text-[#DFB960] font-medium"
              >
                Família Brasileiro Imóveis · Itupeva e Região
              </motion.p>
            </motion.div>
          </div>

          {/* Subtle Bottom 7s Progress Line */}
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 6.25, ease: 'linear' }}
            className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#9A7422] via-[#DFB960] to-[#9A7422] origin-left opacity-80"
          />

          {/* Discreet Skip Action */}
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.72 }}
            whileHover={{ opacity: 1 }}
            transition={{ delay: 1.0 }}
            onClick={(e) => {
              e.stopPropagation();
              setVisible(false);
            }}
            className="absolute bottom-6 right-6 text-[11px] uppercase tracking-[0.2em] text-neutral-400 hover:text-[#DFB960] transition-colors px-3 py-1.5"
          >
            Entrar no site →
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
