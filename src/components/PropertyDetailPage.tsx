import {
  ArrowLeft,
  ArrowUpRight,
  BedDouble,
  Building2,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Images,
  Instagram,
  Lock,
  MapPin,
  Maximize2,
  MessageCircle,
  Ruler,
  ShieldCheck,
  ShowerHead,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { OFFICIAL_INSTAGRAM_URL } from '../data/verifiedAudit';
import { submitLeadToFirestore } from '../lib/firebase';
import {
  VALIDATION_LIMITS,
  type PropertyListing,
  type SiteSettings,
} from '../types/domain';
import { BrandMark } from './BrandMark';
import { FloatingSocialButtons } from './FloatingSocialButtons';
import { CinematicReveal, LuxuryButton, SpotlightCard } from './LuxuryPrimitives';
import { Navbar } from './Navbar';
import { PROPERTY_TYPE_LABELS, PropertyImage } from './PropertyImage';
import { VirtualAssistantWidget } from './VirtualAssistantWidget';

interface PropertyDetailPageProps {
  property: PropertyListing;
  allProperties: PropertyListing[];
  settings: SiteSettings;
  onBackToCatalog: () => void;
  onNavigateHomeSection: (sectionId?: string) => void;
  onSelectProperty: (prop: PropertyListing) => void;
  onOpenAdmin: () => void;
}

interface ExtractedSpecs {
  bedrooms?: string;
  suites?: string;
  bathrooms?: string;
  parking?: string;
  area?: string;
  conditions: string[];
}

function extractPropertySpecs(prop: PropertyListing): ExtractedSpecs {
  const text = `${prop.title} ${prop.description}`;
  const lower = text.toLowerCase();

  const bedroomsMatch = text.match(/(\d{1,2})\s*(?:dormit[óo]rios?|quartos?|dorms?)/i);
  const suitesMatch = text.match(/(\d{1,2})\s*su[íi]tes?/i);
  const bathroomsMatch = text.match(/(\d{1,2})\s*(?:banheiros?|wcs?)/i);
  const parkingMatch =
    text.match(/(\d{1,2})\s*vagas?(?:\s+de\s+garagem)?/i) ||
    text.match(/garagem\s+(?:para|coberta\s+para)?\s*(\d{1,2})\s*(?:carros?|ve[íi]culos?|vagas?)/i);

  const areaCandidates = Array.from(
    text.matchAll(/(\d{1,4}(?:[.,]\d{1,3})*)\s*(?:m²|m2|metros(?:\s+quadrados)?)/gi)
  ).map((m) => `${m[1]} m²`);

  const conditions: string[] = [];
  if (lower.includes('aceita financiamento') || lower.includes('financia')) {
    conditions.push('Aceita financiamento');
  }
  if (lower.includes('fgts')) {
    conditions.push('Aceita FGTS');
  }
  if (lower.includes('permuta')) {
    conditions.push('Estuda permuta');
  }
  if (lower.includes('minha casa minha vida') || lower.includes('mcmv')) {
    conditions.push('Elegível Minha Casa Minha Vida');
  }
  if (lower.includes('condomínio') || lower.includes('condominio')) {
    conditions.push('Localização em condomínio');
  }

  return {
    bedrooms: prop.bedrooms || (bedroomsMatch ? bedroomsMatch[1].replace(/^0/, '') : undefined),
    suites: suitesMatch ? suitesMatch[1].replace(/^0/, '') : undefined,
    bathrooms: prop.bathrooms || (bathroomsMatch ? bathroomsMatch[1].replace(/^0/, '') : undefined),
    parking: prop.parking || (parkingMatch ? parkingMatch[1].replace(/^0/, '') : undefined),
    area: prop.areaLabel || areaCandidates[0],
    conditions,
  };
}

function formatDescriptionLines(description: string): string[] {
  if (!description.trim()) return [];
  const normalized = description
    .replace(/\r\n/g, '\n')
    .replace(/\s+-\s+/g, '\n- ')
    .replace(/\s+•\s+/g, '\n• ');
  return normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function PropertyDetailPage({
  property,
  allProperties,
  settings,
  onBackToCatalog,
  onNavigateHomeSection,
  onSelectProperty,
  onOpenAdmin,
}: PropertyDetailPageProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const albumPhotos = useMemo(() => {
    if (Array.isArray(property.galleryUrls) && property.galleryUrls.length > 0) {
      return property.galleryUrls;
    }
    const list: string[] = [];
    if (property.imageUrl) list.push(property.imageUrl);
    if (property.miniImageUrl && property.miniImageUrl !== property.imageUrl) {
      list.push(property.miniImageUrl);
    }
    return list;
  }, [property.galleryUrls, property.imageUrl, property.miniImageUrl]);

  const activePhotoUrl = albumPhotos[activePhotoIndex] || property.imageUrl;

  // Lead form state bound to current property
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [leadFeedback, setLeadFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setLightboxOpen(false);
    setActivePhotoIndex(0);
    setLeadFeedback(null);
    setMessage(
      `Olá! Gostaria de receber mais informações, confirmar disponibilidade e agendar visita para o imóvel ${
        property.code ? `Código ${property.code} — ` : ''
      }${property.title}.`
    );
  }, [property.id, property.code, property.title]);

  useEffect(() => {
    if (albumPhotos.length <= 1 && !lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && lightboxOpen) {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowLeft' && albumPhotos.length > 1) {
        setActivePhotoIndex((prev) => (prev - 1 + albumPhotos.length) % albumPhotos.length);
      } else if (e.key === 'ArrowRight' && albumPhotos.length > 1) {
        setActivePhotoIndex((prev) => (prev + 1) % albumPhotos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [albumPhotos.length, lightboxOpen]);

  useEffect(() => {
    if (albumPhotos.length <= 1) return;
    const nextUrl = albumPhotos[(activePhotoIndex + 1) % albumPhotos.length];
    const prevUrl = albumPhotos[(activePhotoIndex - 1 + albumPhotos.length) % albumPhotos.length];
    [nextUrl, prevUrl].forEach((url) => {
      if (!url) return;
      const img = new window.Image();
      img.referrerPolicy = 'no-referrer';
      img.src = url;
    });
  }, [albumPhotos, activePhotoIndex]);

  const specs = useMemo(() => extractPropertySpecs(property), [property]);
  const descriptionLines = useMemo(
    () => formatDescriptionLines(property.description),
    [property.description]
  );

  const relatedProperties = useMemo(() => {
    return allProperties
      .filter((p) => p.id !== property.id && p.published && p.approved)
      .sort((a, b) => {
        const aScore =
          (a.city === property.city ? 2 : 0) +
          (a.propertyType === property.propertyType ? 2 : 0) +
          (a.imageUrl ? 1 : 0);
        const bScore =
          (b.city === property.city ? 2 : 0) +
          (b.propertyType === property.propertyType ? 2 : 0) +
          (b.imageUrl ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 6);
  }, [allProperties, property]);

  const whatsappDirectUrl = `${settings.whatsappUrl}?text=${encodeURIComponent(
    `Olá André Brasileiro! Tenho interesse no imóvel ${
      property.code ? `Código ${property.code} — ` : ''
    }${property.title}${property.priceLabel ? ` (${property.priceLabel})` : ''}. Gostaria de mais informações.`
  )}`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const handleLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLeadFeedback(null);

    if (name.trim().length < 2) {
      setLeadFeedback({ type: 'error', text: 'Informe seu nome completo.' });
      return;
    }
    if (phone.trim().length < 8) {
      setLeadFeedback({ type: 'error', text: 'Informe um WhatsApp ou telefone válido.' });
      return;
    }
    if (!lgpdConsent) {
      setLeadFeedback({
        type: 'error',
        text: 'Marque a autorização de contato (LGPD) antes de enviar.',
      });
      return;
    }

    setSubmittingLead(true);
    const interestLabel = `Cód. ${property.code || property.id} — ${property.title}`.slice(
      0,
      VALIDATION_LIMITS.leadInterestMax
    );

    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim().slice(0, VALIDATION_LIMITS.leadNameMax),
          phone: phone.trim().slice(0, VALIDATION_LIMITS.leadPhoneMax),
          email: email.trim().slice(0, VALIDATION_LIMITS.emailMax),
          interest: interestLabel,
          message: message.trim().slice(0, VALIDATION_LIMITS.leadMessageMax),
          propertyId: property.id,
          lgpdConsent: true,
          origin: 'public_form',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: string; message?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'Não foi possível enviar sua solicitação.');
      }

      if (data.id) {
        void submitLeadToFirestore({
          id: data.id,
          name: name.trim().slice(0, VALIDATION_LIMITS.leadNameMax),
          phone: phone.trim().slice(0, VALIDATION_LIMITS.leadPhoneMax),
          email: email.trim().slice(0, VALIDATION_LIMITS.emailMax),
          interest: interestLabel,
          message: message.trim().slice(0, VALIDATION_LIMITS.leadMessageMax),
          propertyId: property.id,
          origin: 'public_form',
        });
      }

      setName('');
      setPhone('');
      setEmail('');
      setLgpdConsent(false);
      setLeadFeedback({
        type: 'success',
        text: 'Solicitação registrada! Nossa equipe retornará em breve.',
      });
    } catch (err) {
      setLeadFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao registrar solicitação.',
      });
    } finally {
      setSubmittingLead(false);
    }
  };

  const specTiles = [
    specs.area && { label: 'Área', value: specs.area, icon: Ruler },
    specs.bedrooms && { label: 'Dormitórios', value: specs.bedrooms, icon: BedDouble },
    specs.suites && { label: 'Suítes', value: specs.suites, icon: Building2 },
    specs.bathrooms && { label: 'Banheiros', value: specs.bathrooms, icon: ShowerHead },
    specs.parking && { label: 'Vagas', value: specs.parking, icon: Car },
    { label: 'Localização', value: property.city, icon: MapPin },
  ].filter(Boolean) as Array<{ label: string; value: string; icon: typeof Ruler }>;

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#141418] flex flex-col">
      <Navbar
        brandName={settings.brandName}
        whatsappUrl={settings.whatsappUrl}
        onNavigateHome={onNavigateHomeSection}
      />

      <main className="flex-1">
        {/* Top Breadcrumb & Quick Actions Bar */}
        <div className="bg-white border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
              <button
                type="button"
                onClick={onBackToCatalog}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-300 bg-[#F8F6F1] text-[#0A0B0E] font-semibold hover:border-[#0A0B0E] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar para imóveis
              </button>
              <span className="hidden sm:inline text-neutral-300">/</span>
              <span className="hidden sm:inline">{property.city}</span>
              <span className="hidden sm:inline text-neutral-300">/</span>
              <span className="hidden sm:inline font-mono text-[#0A0B0E] font-medium tabular-nums">
                {property.code ? `Código ${property.code}` : property.id}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-300 text-xs font-medium text-[#0A0B0E] hover:border-[#0A0B0E] transition-colors"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Link copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Compartilhar imóvel
                  </>
                )}
              </button>
              {property.permalink && (
                <a
                  href={property.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-300 text-xs font-medium text-neutral-700 hover:border-[#0A0B0E] hover:text-[#0A0B0E] transition-colors"
                >
                  Ficha original
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Architectural Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-8"
          >
            {/* Main Photo Frame with Full Multi-Photo Album & Automatic Transparent Watermark */}
            <div className="space-y-3">
              <div className="relative rounded-3xl overflow-hidden border border-neutral-200 bg-[#0A0B0E] shadow-[0_24px_60px_-24px_rgba(10,11,14,0.35)]">
                <div className="aspect-[16/10] sm:aspect-[16/8] max-h-[560px] w-full overflow-hidden relative bg-[#0A0B0E]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activePhotoUrl || `photo-${activePhotoIndex}`}
                      initial={{ opacity: 0, scale: 1.018 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                      className="w-full h-full will-change-[opacity,transform]"
                    >
                      <PropertyImage
                        prop={property}
                        srcOverride={activePhotoUrl}
                        watermarkMode="detail"
                        fetchPriority="high"
                        className="w-full h-full object-cover object-center"
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                  <div className="flex flex-wrap items-center gap-2">
                    {property.code && (
                      <span className="px-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md text-[#DFB960] text-xs font-mono font-semibold tabular-nums border border-[#C8A24B]/30">
                        Código {property.code}
                      </span>
                    )}
                    <span className="px-3.5 py-1.5 rounded-full bg-white/92 backdrop-blur-md text-[#0A0B0E] text-xs font-semibold">
                      {PROPERTY_TYPE_LABELS[property.propertyType] || 'Imóvel'}
                    </span>
                  </div>

                  {albumPhotos.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md text-white text-xs font-mono tabular-nums border border-white/15">
                      <Images className="w-3.5 h-3.5 text-[#DFB960]" />
                      Foto {activePhotoIndex + 1} de {albumPhotos.length}
                    </span>
                  )}
                </div>

                {albumPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePhotoIndex(
                          (prev) => (prev - 1 + albumPhotos.length) % albumPhotos.length
                        )
                      }
                      aria-label="Foto anterior"
                      className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/75 backdrop-blur-md text-white flex items-center justify-center hover:bg-black transition-colors border border-white/20"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePhotoIndex((prev) => (prev + 1) % albumPhotos.length)
                      }
                      aria-label="Próxima foto"
                      className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/75 backdrop-blur-md text-white flex items-center justify-center hover:bg-black transition-colors border border-white/20"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}

                {albumPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="absolute bottom-4 left-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/75 backdrop-blur-md text-white text-xs font-medium hover:bg-black transition-colors border border-white/15"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#DFB960]" />
                    Ampliar fotografia
                  </button>
                )}
              </div>

              {/* Complete Multi-Photo Album Thumbnail Selector */}
              {albumPhotos.length > 1 && (
                <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0A0B0E] inline-flex items-center gap-1.5">
                      <Images className="w-4 h-4 text-[#9A7422]" />
                      Álbum Completo do Imóvel ({albumPhotos.length} fotos)
                    </span>
                    <span className="text-neutral-500 font-mono tabular-nums">
                      Selecionada: {activePhotoIndex + 1}/{albumPhotos.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 max-h-56 overflow-y-auto pr-1">
                    {albumPhotos.map((photoUrl, idx) => {
                      const isActive = idx === activePhotoIndex;
                      return (
                        <button
                          key={`${photoUrl}-${idx}`}
                          type="button"
                          onClick={() => setActivePhotoIndex(idx)}
                          aria-label={`Selecionar foto ${idx + 1} de ${albumPhotos.length}`}
                          className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all ${
                            isActive
                              ? 'border-[#C8A24B] ring-2 ring-[#C8A24B]/35 scale-[0.98]'
                              : 'border-neutral-200 hover:border-neutral-400 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <PropertyImage
                            prop={property}
                            srcOverride={photoUrl}
                            watermarkMode="thumb"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Editorial Split: Detailed Dossier + Sticky Brokerage Advisor Sidebar */}
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Left 8 Columns: Dossier Content */}
              <div className="lg:col-span-8 space-y-8">
                {/* Headline & Value Summary */}
                <div className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 space-y-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                    <span className="font-semibold text-[#9A7422]">
                      {PROPERTY_TYPE_LABELS[property.propertyType] || 'Oportunidade'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#9A7422]" />
                      {property.neighborhood ? `${property.neighborhood}, ${property.city}` : property.city}
                    </span>
                    {property.code && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Ref. {property.code}</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-neutral-200 pb-6">
                    <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-tight text-[#0A0B0E] text-balance">
                      {property.title}
                    </h1>
                    {property.priceLabel && (
                      <div className="sm:text-right shrink-0">
                        <p className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">
                          Valor Informado
                        </p>
                        <p className="text-2xl sm:text-3xl font-bold text-[#9A7422] tabular-nums mt-0.5">
                          {property.priceLabel}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Specs Metric Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {specTiles.map((spec) => {
                      const Icon = spec.icon;
                      return (
                        <div
                          key={spec.label}
                          className="p-4 rounded-2xl bg-[#F8F6F1] border border-neutral-200/80 space-y-1"
                        >
                          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                            <Icon className="w-3.5 h-3.5 text-[#9A7422]" />
                            <span>{spec.label}</span>
                          </div>
                          <p className="text-sm sm:text-base font-bold text-[#0A0B0E] tabular-nums">
                            {spec.value}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {(() => {
                    const combinedTags = Array.from(
                      new Set([...(property.highlights || []), ...specs.conditions].filter(Boolean))
                    );
                    if (combinedTags.length === 0) return null;
                    return (
                      <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-neutral-800">
                        {combinedTags.map((cond) => (
                          <span key={cond} className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#9A7422]" />
                            {cond}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* Full Formatted Description */}
                <CinematicReveal className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                    <div>
                      <p className="text-xs font-medium text-[#9A7422]">Memorial Descritivo</p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0B0E]">
                        Detalhes completos do imóvel
                      </h2>
                    </div>
                    <BrandMark size={46} />
                  </div>

                  {descriptionLines.length > 0 ? (
                    <div className="space-y-3 text-sm sm:text-base text-neutral-700 leading-relaxed">
                      {descriptionLines.map((line, i) => {
                        const isBullet = line.startsWith('-') || line.startsWith('•');
                        return isBullet ? (
                          <p key={i} className="flex items-start gap-2.5 text-neutral-800">
                            <span aria-hidden="true" className="text-[#9A7422] font-bold">
                              ·
                            </span>
                            <span>{line.replace(/^[-•]\s*/, '')}</span>
                          </p>
                        ) : (
                          <p key={i}>{line}</p>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-neutral-600 leading-relaxed">
                      Consulte o corretor André Brasileiro para obter o descritivo técnico completo,
                      plantas e disponibilidade atualizada deste imóvel.
                    </p>
                  )}
                </CinematicReveal>

                {/* Optional Property Tour Video uploaded via Vercel Blob */}
                {property.videoUrl && (
                  <CinematicReveal className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 space-y-4">
                    <div>
                      <p className="text-xs font-medium text-[#9A7422]">Apresentação em Vídeo</p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0B0E]">
                        Conheça os detalhes em movimento
                      </h2>
                    </div>
                    <div className="rounded-2xl overflow-hidden bg-black aspect-video border border-neutral-200">
                      <video
                        controls
                        preload="metadata"
                        poster={property.imageUrl || undefined}
                        className="w-full h-full object-contain"
                        src={property.videoUrl}
                      />
                    </div>
                  </CinematicReveal>
                )}

                {/* Brokerage Verification & Advisory Block */}
                <CinematicReveal
                  delay={0.08}
                  className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 grid sm:grid-cols-12 gap-6 items-center"
                >
                  <div className="sm:col-span-3 flex justify-center sm:justify-start">
                    <div className="p-4 rounded-2xl bg-[#0A0B0E] flex items-center justify-center">
                      <BrandMark size={84} />
                    </div>
                  </div>
                  <div className="sm:col-span-9 space-y-3">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A7422]">
                      <ShieldCheck className="w-4 h-4" />
                      Atendimento Direto Família Brasileiro Imóveis
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#0A0B0E]">
                      Visitas acompanhadas e análise transparente em {property.city}
                    </h3>
                    <p className="text-sm text-neutral-600 leading-relaxed">
                      Todas as informações e valores estão sujeitos à confirmação de disponibilidade
                      junto ao proprietário no momento do atendimento. Fale diretamente com{' '}
                      <strong>André Brasileiro</strong> para agendar visita presencial ou consultar
                      condições de financiamento e permuta.
                    </p>
                  </div>
                </CinematicReveal>
              </div>

              {/* Right 4 Columns: Sticky Advisor & Lead Capture */}
              <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
                <div className="bg-[#0A0B0E] text-white border border-neutral-800 rounded-3xl p-6 sm:p-7 space-y-5 shadow-[0_24px_50px_-20px_rgba(10,11,14,0.45)]">
                  <div className="flex items-center gap-3.5">
                    <BrandMark size={52} />
                    <div>
                      <p className="text-xs text-[#DFB960] font-medium">Corretor Responsável</p>
                      <p className="font-display text-xl font-bold text-white">André Brasileiro</p>
                      <p className="text-xs text-neutral-400">{settings.instagramHandle}</p>
                    </div>
                  </div>

                  {property.priceLabel && (
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                      <p className="text-[11px] text-neutral-400">Investimento do Imóvel</p>
                      <p className="text-xl font-bold text-[#DFB960] tabular-nums mt-0.5">
                        {property.priceLabel}
                      </p>
                      {property.code && (
                        <p className="text-[11px] font-mono text-neutral-400 mt-1 tabular-nums">
                          Código de referência: {property.code}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-3">
                    <LuxuryButton
                      href={whatsappDirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="gold"
                      className="w-full"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Falar no WhatsApp Agora
                    </LuxuryButton>
                    <LuxuryButton
                      href={OFFICIAL_INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="outline"
                      className="w-full !bg-white/10 !text-white !border-white/25 hover:!bg-white/20"
                    >
                      <Instagram className="w-4 h-4 text-[#DFB960]" />
                      Ver perfil {settings.instagramHandle}
                    </LuxuryButton>
                  </div>

                  <p className="text-xs text-neutral-400 leading-relaxed border-t border-white/10 pt-4">
                    Atendimento comercial: <strong className="text-white tabular-nums">{settings.whatsappNumber}</strong>
                  </p>
                </div>

                {/* Inline Visit & Dossier Form */}
                <form
                  onSubmit={handleLeadSubmit}
                  className="bg-white border border-neutral-200 rounded-3xl p-6 space-y-4 shadow-sm"
                >
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#0A0B0E]">
                      Agendar visita ou receber informações
                    </h3>
                    <p className="text-xs text-neutral-500 mt-1">
                      Envie seu contato referente ao imóvel{' '}
                      <strong className="text-[#0A0B0E]">
                        {property.code ? `Cód. ${property.code}` : property.title}
                      </strong>
                      .
                    </p>
                  </div>

                  <div className="space-y-3">
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.leadNameMax}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Seu nome completo *"
                      aria-label="Nome completo"
                      className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                    />
                    <input
                      type="tel"
                      required
                      maxLength={VALIDATION_LIMITS.leadPhoneMax}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="WhatsApp (ex: 11 99999-9999) *"
                      aria-label="WhatsApp ou telefone"
                      className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                    />
                    <input
                      type="email"
                      maxLength={VALIDATION_LIMITS.emailMax}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="E-mail (opcional)"
                      aria-label="E-mail"
                      className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                    />
                    <textarea
                      rows={3}
                      maxLength={VALIDATION_LIMITS.leadMessageMax}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      aria-label="Mensagem"
                      className="w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-[11px] text-neutral-600 cursor-pointer leading-relaxed">
                    <input
                      type="checkbox"
                      checked={lgpdConsent}
                      onChange={(e) => setLgpdConsent(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-neutral-300 text-[#0A0B0E] focus:ring-[#C8A24B]"
                    />
                    <span>{settings.lgpdNotice}</span>
                  </label>

                  {leadFeedback && (
                    <div
                      role="status"
                      className={`p-3 rounded-xl text-xs font-medium ${
                        leadFeedback.type === 'success'
                          ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                          : 'bg-red-50 text-red-900 border border-red-200'
                      }`}
                    >
                      {leadFeedback.text}
                    </div>
                  )}

                  <LuxuryButton
                    type="submit"
                    disabled={submittingLead}
                    variant="obsidian"
                    className="w-full"
                  >
                    {submittingLead ? 'Enviando...' : 'Solicitar atendimento'}
                  </LuxuryButton>
                </form>
              </aside>
            </div>

            {/* Related Properties Section */}
            {relatedProperties.length > 0 && (
              <section className="pt-10 border-t border-neutral-200 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#9A7422]">Continue explorando</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0B0E]">
                      Outros imóveis semelhantes em {property.city} e região
                    </h2>
                  </div>
                  <LuxuryButton
                    onClick={onBackToCatalog}
                    variant="outline"
                    className="!px-4 !py-2 !text-xs"
                  >
                    Ver todos os {allProperties.length} imóveis
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </LuxuryButton>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {relatedProperties.map((rel) => (
                    <SpotlightCard
                      key={rel.id}
                      className="bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col justify-between group"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectProperty(rel)}
                          className="block w-full aspect-[4/3] bg-neutral-100 overflow-hidden relative text-left"
                        >
                          <PropertyImage
                            prop={rel}
                            watermarkMode="card"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          {rel.code && (
                            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-sm text-white text-[11px] font-mono tabular-nums">
                              Cód. {rel.code}
                            </span>
                          )}
                        </button>
                        <div className="p-5 space-y-2">
                          <div className="text-xs text-neutral-500 flex items-center gap-2">
                            <span className="font-medium text-[#9A7422]">
                              {PROPERTY_TYPE_LABELS[rel.propertyType] || 'Imóvel'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{rel.city}</span>
                          </div>
                          <h3 className="text-base font-semibold text-[#0A0B0E] line-clamp-2">
                            {rel.title}
                          </h3>
                          {rel.priceLabel && (
                            <p className="text-sm font-bold text-[#0A0B0E] tabular-nums">
                              {rel.priceLabel}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="px-5 py-3.5 border-t border-neutral-100">
                        <LuxuryButton
                          onClick={() => onSelectProperty(rel)}
                          variant="obsidian"
                          className="w-full !py-2 !text-xs"
                        >
                          Ver página do imóvel
                        </LuxuryButton>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>
              </section>
            )}
          </motion.div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#0A0B0E] text-neutral-300 border-t border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <BrandMark size={44} />
            <div>
              <p className="font-display text-lg font-bold text-white">{settings.brandName}</p>
              <p className="text-xs text-neutral-400">
                {settings.instagramHandle} · {settings.region}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button
              type="button"
              onClick={onBackToCatalog}
              className="text-neutral-300 hover:text-white transition-colors"
            >
              Catálogo Completo
            </button>
            <a
              href={OFFICIAL_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-neutral-400 hover:text-white transition-colors"
            >
              Instagram Oficial
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 text-neutral-500 hover:text-[#DFB960] transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Área Administrativa
            </button>
          </div>
        </div>
      </footer>

      {/* Lightbox Modal (Full Screen Cinema Viewer with Crossfade & Official Watermark) */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-4 gap-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Fotografia ampliada - ${property.title}`}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Fechar ampliação"
              className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {albumPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActivePhotoIndex(
                      (prev) => (prev - 1 + albumPhotos.length) % albumPhotos.length
                    )
                  }
                  aria-label="Foto anterior"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhotoIndex((prev) => (prev + 1) % albumPhotos.length)}
                  aria-label="Próxima foto"
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            <div className="max-w-5xl w-full aspect-[16/10] rounded-2xl overflow-hidden border border-white/15 bg-black relative">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`lb-${activePhotoUrl || activePhotoIndex}`}
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full h-full will-change-[opacity,transform]"
                >
                  <PropertyImage
                    prop={property}
                    srcOverride={activePhotoUrl}
                    watermarkMode="detail"
                    className="w-full h-full object-contain"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {albumPhotos.length > 0 && (
              <div className="text-xs font-mono text-neutral-300 tabular-nums">
                Foto {activePhotoIndex + 1} de {albumPhotos.length} · {property.title}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <FloatingSocialButtons whatsappUrl={settings.whatsappUrl} />

      <VirtualAssistantWidget
        brandName={settings.brandName}
        instagramHandle={settings.instagramHandle}
        whatsappUrl={settings.whatsappUrl}
        whatsappNumber={settings.whatsappNumber}
        region={settings.region}
      />
    </div>
  );
}
