import { Menu, MessageCircle, X } from 'lucide-react';
import { useEffect, useState, type MouseEvent } from 'react';
import { BrandMark } from './BrandMark';
import { LuxuryButton, ScrollProgressBar } from './LuxuryPrimitives';

interface NavbarProps {
  brandName: string;
  whatsappUrl: string;
  onNavigateHome?: (sectionId?: string) => void;
}

export function Navbar({ brandName, whatsappUrl, onNavigateHome }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { href: '#inicio', id: 'inicio', label: 'Início' },
    { href: '#destaques', id: 'destaques', label: 'Destaques' },
    { href: '#oportunidades', id: 'oportunidades', label: 'Imóveis' },
    { href: '#atuacao', id: 'atuacao', label: 'Atuação' },
    { href: '#contato', id: 'contato', label: 'Contato' },
  ];

  const handleNavClick = (e: MouseEvent<HTMLAnchorElement>, sectionId?: string) => {
    setMobileOpen(false);
    if (onNavigateHome) {
      e.preventDefault();
      onNavigateHome(sectionId);
    }
  };

  return (
    <>
      <ScrollProgressBar />
      <header
        className={`sticky top-0 z-40 transition-colors duration-300 backdrop-blur-md border-b ${
          scrolled
            ? 'bg-[#F8F6F1]/95 border-neutral-200/90 shadow-[0_8px_30px_-18px_rgba(10,11,14,0.18)]'
            : 'bg-[#F8F6F1]/88 border-neutral-200/60'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark + Official Transparent Crest */}
          <a
            href="#inicio"
            onClick={(e) => handleNavClick(e, 'inicio')}
            className="inline-flex items-center gap-3 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0B0E] whitespace-nowrap shrink-0"
          >
            <BrandMark size={38} />
            <span>{brandName}</span>
          </a>

          {/* Zone 2: Concise single-line editorial nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.id)}
                className="relative py-1 hover:text-[#0A0B0E] transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:scale-x-0 hover:after:scale-x-100 after:origin-left after:bg-[#C8A24B] after:transition-transform after:duration-200"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Single primary CTA + mobile drawer button */}
          <div className="flex items-center gap-3 shrink-0">
            <LuxuryButton
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="obsidian"
              className="hidden sm:inline-flex !px-5 !py-2.5 !text-xs"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#DFB960]" />
              WhatsApp
            </LuxuryButton>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-neutral-300 text-[#0A0B0E] hover:bg-neutral-100 transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-neutral-200 bg-[#F8F6F1] px-4 py-4 space-y-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.id)}
                className="block px-4 py-2.5 text-sm font-medium text-[#0A0B0E] rounded-full hover:bg-neutral-200/60"
              >
                {link.label}
              </a>
            ))}
            <div className="pt-2">
              <LuxuryButton
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="obsidian"
                onClick={() => setMobileOpen(false)}
                className="w-full"
              >
                <MessageCircle className="w-4 h-4 text-[#DFB960]" />
                Falar no WhatsApp
              </LuxuryButton>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
