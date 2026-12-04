import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';

interface LuxuryButtonProps {
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  variant?: 'obsidian' | 'gold' | 'outline';
  target?: string;
  rel?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Rounded luxury CTA button with GPU-composited sheen sweep, subtle lift, and crisp focus states.
 */
export function LuxuryButton({
  href,
  onClick,
  type = 'button',
  disabled = false,
  variant = 'obsidian',
  target,
  rel,
  className = '',
  children,
}: LuxuryButtonProps) {
  const baseStyles =
    'group relative inline-flex items-center justify-center gap-2.5 rounded-full px-6 py-3.5 text-xs sm:text-sm font-semibold tracking-wide overflow-hidden transition-transform duration-200 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24B] focus-visible:ring-offset-2 whitespace-nowrap shrink-0';

  const variants = {
    obsidian:
      'bg-[#0A0B0E] text-[#FAF9F6] shadow-[0_10px_28px_-8px_rgba(10,11,14,0.4)] hover:-translate-y-0.5 hover:bg-[#171920]',
    gold:
      'bg-gradient-to-r from-[#C8A24B] via-[#DFB960] to-[#C8A24B] text-[#0A0B0E] shadow-[0_12px_32px_-8px_rgba(200,162,75,0.48)] hover:-translate-y-0.5',
    outline:
      'bg-white/92 backdrop-blur-sm text-[#141418] border border-neutral-300 hover:border-[#0A0B0E] hover:-translate-y-0.5',
  }[variant];

  const sheen = (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/30 to-transparent"
    />
  );

  if (href) {
    return (
      <a href={href} target={target} rel={rel} className={`${baseStyles} ${variants} ${className}`}>
        {sheen}
        <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyles} ${variants} disabled:opacity-60 disabled:pointer-events-none ${className}`}
    >
      {sheen}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

/**
 * Dual-layer cursor-tracking spotlight card with subtle specular gold rim illumination.
 */
export function SpotlightCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ x: 0, y: 0, active: false });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className={`relative overflow-hidden transition-transform duration-200 ease-out hover:-translate-y-0.5 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(460px circle at ${coords.x}px ${coords.y}px, rgba(200, 162, 75, 0.13), transparent 62%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          padding: '1px',
          background: `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, rgba(200, 162, 75, 0.45), transparent 65%)`,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </div>
  );
}

/**
 * Hairline scroll-progress indicator anchored cleanly at the top edge.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-[#9A7422] via-[#DFB960] to-[#C8A24B] origin-left z-50 pointer-events-none"
    />
  );
}

/**
 * Scroll-reactive parallax container using compositor-only transform.
 */
export function ParallaxFrame({
  children,
  className = '',
  offset = 32,
}: {
  children: ReactNode;
  className?: string;
  offset?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset]);

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <motion.div style={{ y }} className="w-full h-full will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Editorial GPU marquee divider ribbon.
 */
export function ArchitecturalMarquee({ items }: { items: string[] }) {
  const loop = [...items, ...items];

  return (
    <div className="group bg-[#0A0B0E] border-b border-neutral-800/90 py-3.5 overflow-hidden select-none">
      <div className="flex w-max animate-marquee-slow">
        {loop.map((text, idx) => (
          <div
            key={`${text}-${idx}`}
            className="flex items-center gap-6 px-4 text-xs font-medium tracking-wide text-neutral-300 whitespace-nowrap"
          >
            <span>{text}</span>
            <span aria-hidden="true" className="text-[#C8A24B]">
              ·
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Smooth section/card reveal primitive with editorial cubic-bezier curve.
 */
export function CinematicReveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
