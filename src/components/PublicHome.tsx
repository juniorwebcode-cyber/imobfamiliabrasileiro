import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Images,
  Instagram,
  Lock,
  MapPin,
  MessageCircle,
  Play,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  INSTAGRAM_EMPTY_MESSAGE,
  OFFICIAL_INSTAGRAM_URL,
  OFFICIAL_PROFILE_SCREENSHOT,
} from '../data/verifiedAudit';
import { submitLeadToFirestore } from '../lib/firebase';
import {
  VALIDATION_LIMITS,
  type GalleryAsset,
  type InstagramAuditItem,
  type InstagramMediaItem,
  type PropertyListing,
  type ServiceItem,
  type SiteSettings,
  type SocialAccountStatus,
  type TestimonialItem,
} from '../types/domain';
import { BrandMark } from './BrandMark';
import { FloatingSocialButtons } from './FloatingSocialButtons';
import {
  ArchitecturalMarquee,
  CinematicReveal,
  LuxuryButton,
  ParallaxFrame,
  SpotlightCard,
} from './LuxuryPrimitives';
import { Navbar } from './Navbar';
import { PROPERTY_TYPE_LABELS, PropertyImage } from './PropertyImage';
import { VirtualAssistantWidget } from './VirtualAssistantWidget';

interface PublicHomeProps {
  settings: SiteSettings;
  auditItems: InstagramAuditItem[];
  socialAccount: Pick<SocialAccountStatus, 'username' | 'connectionState' | 'lastSyncAt'>;
  instagramMedia: InstagramMediaItem[];
  properties: PropertyListing[];
  services: ServiceItem[];
  galleries: GalleryAsset[];
  testimonials: TestimonialItem[];
  onOpenAdmin: () => void;
  onSelectProperty: (prop: PropertyListing) => void;
}

const PROPERTIES_PER_PAGE = 12;

function formatDatePtBr(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function InstagramMediaCard({ item }: { item: InstagramMediaItem }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const slides =
    item.mediaType === 'CAROUSEL_ALBUM' && item.childrenUrls.length > 0
      ? item.childrenUrls
      : [item.mediaUrl || item.thumbnailUrl].filter(Boolean);
  const activeSrc = slides[slideIdx] || item.thumbnailUrl || '';

  return (
    <SpotlightCard className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden flex flex-col h-full">
      {/* Cabeçalho estilo perfil do Instagram */}
      <div className="px-4 py-3 border-b border-neutral-100 flex items-center justify-between gap-2 bg-white">
        <a
          href={OFFICIAL_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2.5 min-w-0 group"
        >
          <BrandMark size={28} />
          <span className="text-xs font-semibold text-[#0A0B0E] group-hover:text-[#9A7422] transition-colors truncate">
            @{item.username || 'vemcombrasileiro'}
          </span>
        </a>
        <a
          href={item.permalink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir publicação no Instagram"
          className="text-neutral-400 hover:text-[#9A7422] transition-colors shrink-0"
        >
          <Instagram className="w-4 h-4" />
        </a>
      </div>

      {/* Container 3:4 igual em todos os cards para exibir as fotos completas sem cortes */}
      <a
        href={item.permalink}
        target="_blank"
        rel="noopener noreferrer"
        className="relative aspect-[3/4] w-full bg-[#0A0B0E] overflow-hidden block group"
      >
        {item.mediaType === 'VIDEO' || item.mediaType === 'REEL' ? (
          item.mediaUrl ? (
            <video
              controls
              preload="metadata"
              poster={item.thumbnailUrl || undefined}
              className="w-full h-full object-contain bg-[#0A0B0E]"
              src={item.mediaUrl}
            />
          ) : item.thumbnailUrl ? (
            <>
              <img
                src={item.thumbnailUrl}
                alt={item.caption ? item.caption.slice(0, 80) : 'Vídeo oficial no Instagram'}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain bg-[#0A0B0E] transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-center justify-center">
                <span className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/95 text-[#0A0B0E] rounded-full text-xs font-semibold shadow-lg">
                  <Play className="w-3.5 h-3.5" />
                  Assistir no Instagram
                </span>
              </div>
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[#0A0B0E] text-white p-6 text-center">
              <span className="inline-flex items-center gap-2 text-sm underline underline-offset-4">
                <Play className="w-4 h-4 text-[#DFB960]" />
                Ver Reel no Instagram
              </span>
            </div>
          )
        ) : activeSrc ? (
          <img
            src={activeSrc}
            alt={item.caption ? item.caption.slice(0, 90) : 'Publicação @vemcombrasileiro'}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain bg-[#0A0B0E] transition-transform duration-500 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-neutral-100 text-neutral-500 text-xs">
            Visualização disponível no Instagram
          </div>
        )}

        {slides.length > 1 && (
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length);
              }}
              aria-label="Slide anterior"
              className="w-9 h-9 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-black transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 rounded-full bg-black/75 text-white text-xs font-mono tabular-nums">
              {slideIdx + 1}/{slides.length}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setSlideIdx((prev) => (prev + 1) % slides.length);
              }}
              aria-label="Próximo slide"
              className="w-9 h-9 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-black transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </a>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {item.timestamp && (
            <p className="text-xs text-neutral-500 tabular-nums">
              {formatDatePtBr(item.timestamp)}
            </p>
          )}
          <p className="text-sm text-neutral-700 leading-relaxed line-clamp-3 whitespace-pre-line">
            {item.caption || 'Publicação oficial do perfil @vemcombrasileiro.'}
          </p>
        </div>

        <a
          href={item.permalink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A0B0E] hover:text-[#9A7422] transition-colors"
        >
          Ver publicação no Instagram
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </SpotlightCard>
  );
}

function getPropertyAlbum(prop: PropertyListing): string[] {
  if (Array.isArray(prop.galleryUrls) && prop.galleryUrls.length > 0) {
    return prop.galleryUrls;
  }
  const list: string[] = [];
  if (prop.imageUrl) list.push(prop.imageUrl);
  if (prop.miniImageUrl && prop.miniImageUrl !== prop.imageUrl) list.push(prop.miniImageUrl);
  return list;
}

function parsePriceNumber(priceLabel: string): number | null {
  if (!priceLabel) return null;
  const normalized = priceLabel.toLowerCase().trim();
  const numMatch = normalized.match(/([\d.,]+)/);
  if (!numMatch) return null;
  let numeric = numMatch[1];
  if (numeric.includes(',') && numeric.includes('.')) {
    numeric = numeric.replace(/\./g, '').replace(',', '.');
  } else if (numeric.includes(',')) {
    numeric = numeric.replace(',', '.');
  } else if ((numeric.match(/\./g) || []).length >= 1) {
    // e.g. 970.000 -> 970000
    const parts = numeric.split('.');
    if (parts[parts.length - 1].length === 3) {
      numeric = numeric.replace(/\./g, '');
    }
  }
  const value = Number.parseFloat(numeric);
  if (Number.isNaN(value)) return null;
  if (normalized.includes('milhã') || normalized.includes('milho') || /\bmi\b/.test(normalized)) {
    return value * 1_000_000;
  }
  if (normalized.includes('mil') && value < 10_000) {
    return value * 1_000;
  }
  return value;
}

function PropertyCatalogCard({
  prop,
  onSelectProperty,
  onInquiryOnProperty,
}: {
  prop: PropertyListing;
  onSelectProperty: (prop: PropertyListing) => void;
  onInquiryOnProperty: (prop: PropertyListing) => void;
}) {
  const photos = useMemo(() => getPropertyAlbum(prop), [prop]);
  const [photoIdx, setPhotoIdx] = useState(0);

  useEffect(() => {
    setPhotoIdx(0);
  }, [prop.id]);

  const activePhoto = photos[photoIdx] || prop.imageUrl;
  const specSummary = [
    prop.bedrooms ? `${prop.bedrooms} qts` : '',
    prop.bathrooms ? `${prop.bathrooms} ban` : '',
    prop.parking ? `${prop.parking} vgs` : '',
    prop.areaLabel || '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <SpotlightCard className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden flex flex-col justify-between group">
      <div>
        <div className="relative aspect-[4/3] bg-neutral-100 overflow-hidden">
          <button
            type="button"
            onClick={() => onSelectProperty(prop)}
            className="block w-full h-full text-left"
          >
            <PropertyImage
              prop={prop}
              srcOverride={activePhoto}
              watermarkMode="card"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
          </button>

          {photos.length > 1 && (
            <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between pointer-events-none">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhotoIdx((prev) => (prev - 1 + photos.length) % photos.length);
                }}
                aria-label="Foto anterior do imóvel"
                className="pointer-events-auto w-8 h-8 rounded-full bg-black/75 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black transition-colors border border-white/15"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-sm text-[#DFB960] text-[11px] font-mono tabular-nums">
                {photoIdx + 1}/{photos.length}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhotoIdx((prev) => (prev + 1) % photos.length);
                }}
                aria-label="Próxima foto do imóvel"
                className="pointer-events-auto w-8 h-8 rounded-full bg-black/75 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black transition-colors border border-white/15"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
            <span className="font-semibold text-[#9A7422]">
              {PROPERTY_TYPE_LABELS[prop.propertyType] || 'Oportunidade'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 shrink-0 text-neutral-400" />
              {prop.neighborhood ? `${prop.neighborhood}, ${prop.city}` : prop.city}
            </span>
            {prop.code && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-neutral-600 tabular-nums">Cód. {prop.code}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelectProperty(prop)}
            className="text-left block w-full"
          >
            <h3 className="text-lg font-semibold text-[#0A0B0E] leading-snug line-clamp-2 hover:text-[#9A7422] transition-colors">
              {prop.title}
            </h3>
          </button>
          {(prop.priceLabel || specSummary) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-[#0A0B0E] tabular-nums">
              {prop.priceLabel && <span>{prop.priceLabel}</span>}
              {prop.priceLabel && specSummary && (
                <span aria-hidden="true" className="text-neutral-300 font-normal">
                  ·
                </span>
              )}
              {specSummary && (
                <span className="text-neutral-600 font-medium text-xs">{specSummary}</span>
              )}
            </div>
          )}
          {prop.description && (
            <p className="text-sm text-neutral-600 leading-relaxed line-clamp-3">
              {prop.description}
            </p>
          )}
        </div>
      </div>

      <div className="px-6 py-4 border-t border-neutral-100 flex items-center justify-between gap-2.5">
        <LuxuryButton
          onClick={() => onSelectProperty(prop)}
          variant="obsidian"
          className="!px-4 !py-2 !text-xs"
        >
          Ver detalhes
        </LuxuryButton>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onInquiryOnProperty(prop)}
            className="text-xs font-semibold text-[#9A7422] hover:text-[#0A0B0E] transition-colors"
          >
            Tenho interesse
          </button>
          {prop.permalink && (
            <a
              href={prop.permalink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir ficha original do imóvel ${prop.code || prop.title}`}
              className="text-xs font-medium text-neutral-500 hover:text-[#0A0B0E] inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </SpotlightCard>
  );
}

export function PublicHome({
  settings,
  auditItems,
  socialAccount,
  instagramMedia,
  properties,
  services,
  galleries,
  testimonials,
  onOpenAdmin,
  onSelectProperty,
}: PublicHomeProps) {
  const [propertyFilter, setPropertyFilter] = useState<'all' | PropertyListing['propertyType']>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroSearchInput, setHeroSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const [heroSlideIdx, setHeroSlideIdx] = useState(0);

  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroBgY = useTransform(heroScrollProgress, [0, 1], ['0%', '18%']);
  const heroContentOpacity = useTransform(heroScrollProgress, [0, 0.85], [1, 0.25]);

  const heroSlides = useMemo(() => {
    const candidates = properties.filter((p) => Boolean(p.imageUrl));
    const prioritized = [
      ...candidates.filter((p) => p.featured || (p.galleryUrls?.length || 0) >= 6),
      ...candidates.filter((p) => !p.featured && (p.galleryUrls?.length || 0) < 6),
    ];
    const seenUrls = new Set<string>();
    const slides: Array<{
      property: PropertyListing | null;
      imageUrl: string;
      title: string;
      subtitle: string;
    }> = [];

    for (const prop of prioritized) {
      if (slides.length >= 16) break;
      const url = prop.imageUrl;
      if (!url || seenUrls.has(url)) continue;
      seenUrls.add(url);
      slides.push({
        property: prop,
        imageUrl: url,
        title: prop.title,
        subtitle: [
          prop.code ? `Cód. ${prop.code}` : '',
          prop.city,
          prop.priceLabel,
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }

    if (slides.length === 0) {
      slides.push({
        property: null,
        imageUrl:
          settings.heroImageUrl || '/src/assets/images/hero_architecture_itupeva_1796333766704.jpg',
        title: settings.brandName,
        subtitle: settings.region,
      });
    }

    return slides;
  }, [properties, settings.heroImageUrl, settings.brandName, settings.region]);

  const safeHeroSlideIdx = heroSlides.length > 0 ? heroSlideIdx % heroSlides.length : 0;
  const activeHeroSlide = heroSlides[safeHeroSlideIdx];

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const nextSlide = heroSlides[(safeHeroSlideIdx + 1) % heroSlides.length];
    if (!nextSlide?.imageUrl) return;
    const preloader = new window.Image();
    preloader.referrerPolicy = 'no-referrer';
    preloader.src = nextSlide.imageUrl;
  }, [heroSlides, safeHeroSlideIdx]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [interest, setInterest] = useState('Casas em Condomínio em Itupeva');
  const [message, setMessage] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [leadFeedback, setLeadFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const availableCities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of properties) {
      if (p.city) {
        counts.set(p.city, (counts.get(p.city) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [properties]);

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: properties.length };
    for (const p of properties) {
      counts[p.propertyType] = (counts[p.propertyType] || 0) + 1;
    }
    return counts;
  }, [properties]);

  const featuredProperties = useMemo(() => {
    const rich = properties.filter((p) => (p.galleryUrls?.length || 0) >= 5);
    const pool = rich.length >= 3 ? rich : properties;
    const prioritized = pool.filter((p) => p.featured);
    return (prioritized.length >= 3 ? prioritized : pool).slice(0, 3);
  }, [properties]);

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const searchIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of properties) {
      map.set(
        p.id,
        `${p.code || ''} ${p.title} ${p.neighborhood} ${p.city} ${p.priceLabel} ${p.description}`.toLowerCase()
      );
    }
    return map;
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const list = properties.filter((p) => {
      if (propertyFilter !== 'all' && p.propertyType !== propertyFilter) return false;
      if (cityFilter !== 'all' && p.city !== cityFilter) return false;
      if (q) {
        const hay = searchIndex.get(p.id) || '';
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortOrder === 'price_asc' || sortOrder === 'price_desc') {
      return [...list].sort((a, b) => {
        const pa = parsePriceNumber(a.priceLabel);
        const pb = parsePriceNumber(b.priceLabel);
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return sortOrder === 'price_asc' ? pa - pb : pb - pa;
      });
    }
    return list;
  }, [properties, searchIndex, propertyFilter, cityFilter, deferredSearchQuery, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredProperties.length / PROPERTIES_PER_PAGE));

  useEffect(() => {
    setCurrentPage(1);
  }, [propertyFilter, cityFilter, searchQuery, sortOrder]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedProperties = useMemo(() => {
    const start = (currentPage - 1) * PROPERTIES_PER_PAGE;
    return filteredProperties.slice(start, start + PROPERTIES_PER_PAGE);
  }, [filteredProperties, currentPage]);

  const goToPage = (page: number) => {
    const safePage = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(safePage);
    document.getElementById('oportunidades')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyHeroQuickFilter = (opts: {
    type?: 'all' | PropertyListing['propertyType'];
    city?: string;
    query?: string;
  }) => {
    setPropertyFilter(opts.type ?? 'all');
    setCityFilter(opts.city ?? 'all');
    setSearchQuery(opts.query ?? '');
    document.getElementById('oportunidades')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleHeroSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    applyHeroQuickFilter({ query: heroSearchInput });
  };

  const handleLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLeadFeedback(null);

    if (name.trim().length < 2) {
      setLeadFeedback({ type: 'error', text: 'Informe seu nome completo.' });
      return;
    }
    if (phone.trim().length < 8) {
      setLeadFeedback({ type: 'error', text: 'Informe um número de WhatsApp ou telefone válido.' });
      return;
    }
    if (!lgpdConsent) {
      setLeadFeedback({
        type: 'error',
        text: 'Marque a autorização de contato conforme a LGPD antes de enviar.',
      });
      return;
    }

    setSubmittingLead(true);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim().slice(0, VALIDATION_LIMITS.leadNameMax),
          phone: phone.trim().slice(0, VALIDATION_LIMITS.leadPhoneMax),
          email: email.trim().slice(0, VALIDATION_LIMITS.emailMax),
          interest: interest.trim().slice(0, VALIDATION_LIMITS.leadInterestMax),
          message: message.trim().slice(0, VALIDATION_LIMITS.leadMessageMax),
          propertyId: selectedPropertyId,
          lgpdConsent: true,
          origin: 'public_form',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: string; message?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'Não foi possível registrar seu contato.');
      }

      if (data.id) {
        void submitLeadToFirestore({
          id: data.id,
          name: name.trim().slice(0, VALIDATION_LIMITS.leadNameMax),
          phone: phone.trim().slice(0, VALIDATION_LIMITS.leadPhoneMax),
          email: email.trim().slice(0, VALIDATION_LIMITS.emailMax),
          interest: interest.trim().slice(0, VALIDATION_LIMITS.leadInterestMax),
          message: message.trim().slice(0, VALIDATION_LIMITS.leadMessageMax),
          propertyId: selectedPropertyId,
          origin: 'public_form',
        });
      }

      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
      setSelectedPropertyId('');
      setLgpdConsent(false);
      setLeadFeedback({
        type: 'success',
        text: 'Solicitação registrada com sucesso. Em breve nossa equipe entrará em contato.',
      });
    } catch (err) {
      setLeadFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao enviar solicitação.',
      });
    } finally {
      setSubmittingLead(false);
    }
  };

  const handleInquiryOnProperty = (prop: PropertyListing) => {
    setInterest(`Interesse: ${prop.title}`);
    setSelectedPropertyId(prop.id);
    document.getElementById('contato')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#141418] flex flex-col">
      <Navbar brandName={settings.brandName} whatsappUrl={settings.whatsappUrl} />

      <main className="flex-1">
        {/* 1. CINEMATIC PARALLAX FULL-BLEED HERO */}
        <section
          ref={heroRef}
          id="inicio"
          className="relative overflow-hidden bg-[#0A0B0E] text-white border-b border-neutral-800"
        >
          {/* Full-bleed rotating property showcase background with parallax + crossfade + Ken Burns */}
          <motion.div
            style={{ y: heroBgY }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-y-12 inset-x-0 z-0 will-change-transform bg-[#0A0B0E]"
          >
            <AnimatePresence initial={false} mode="sync">
              <motion.div
                key={activeHeroSlide.imageUrl}
                initial={{ opacity: 0, scale: 1.07 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.35, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 will-change-[opacity,transform]"
              >
                <img
                  src={activeHeroSlide.imageUrl}
                  alt=""
                  fetchPriority={safeHeroSlideIdx === 0 ? 'high' : 'auto'}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center animate-ken-burns"
                />
              </motion.div>
            </AnimatePresence>
          </motion.div>

          {/* Measured WCAG AA luxury contrast scrims & warm radial light */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-[#0A0B0E]/92 via-[#0A0B0E]/74 to-[#0A0B0E]/42"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-t from-[#0A0B0E]/95 via-transparent to-[#0A0B0E]/50"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 right-0 z-0 w-[620px] h-[620px] rounded-full bg-[#C8A24B]/16 blur-3xl"
          />

          <motion.div
            style={{ opacity: heroContentOpacity }}
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-20 lg:pb-20 relative z-10"
          >
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-3xl space-y-7"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <BrandMark size={64} />
                  <div className="text-xs text-neutral-300 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#DFB960]">{settings.instagramHandle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{settings.region}</span>
                    {settings.creci && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{settings.creci}</span>
                      </>
                    )}
                  </div>
                </div>

                <h1
                  style={{ fontSize: 'clamp(2.35rem, 4.6vw, 4.25rem)' }}
                  className="font-display font-bold leading-[1.04] tracking-tight text-white text-balance drop-shadow-sm"
                >
                  {settings.heroTitle}
                </h1>

                <p className="text-base sm:text-lg text-neutral-200 leading-relaxed max-w-[58ch]">
                  {settings.heroSubtitle}
                </p>
              </div>
            </motion.div>

            {/* Quick Architectural Search Dock */}
            <motion.form
              onSubmit={handleHeroSearchSubmit}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="mt-10 bg-black/55 backdrop-blur-md border border-white/15 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]"
            >
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#DFB960] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={heroSearchInput}
                    onChange={(e) => setHeroSearchInput(e.target.value)}
                    placeholder="Buscar por condomínio, bairro, cidade ou código (ex: Gran Ville, 2048)..."
                    aria-label="Busca rápida de imóveis"
                    className="w-full pl-11 pr-4 py-3 text-sm bg-white/10 text-white placeholder:text-neutral-400 border border-white/15 rounded-full focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                  />
                </div>
                <LuxuryButton type="submit" variant="gold" className="!px-7">
                  Buscar no catálogo
                </LuxuryButton>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-neutral-400 mr-1">Acesso rápido:</span>
                {availableCities.slice(0, 3).map(([city, count]) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => applyHeroQuickFilter({ city })}
                    className="px-3 py-1 rounded-full bg-white/8 border border-white/15 text-neutral-200 hover:border-[#DFB960] hover:text-[#DFB960] transition-colors tabular-nums"
                  >
                    {city} ({count})
                  </button>
                ))}
                {(
                  [
                    ['casa_condominio', 'Condomínio'],
                    ['apartamento', 'Apartamentos'],
                    ['chacara', 'Chácaras'],
                    ['terreno', 'Terrenos'],
                  ] as const
                )
                  .filter(([key]) => (typeCounts[key] || 0) > 0)
                  .map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyHeroQuickFilter({ type: key })}
                      className="px-3 py-1 rounded-full bg-white/8 border border-white/15 text-neutral-200 hover:border-[#DFB960] hover:text-[#DFB960] transition-colors tabular-nums"
                    >
                      {label}
                    </button>
                  ))}
              </div>
            </motion.form>

            {/* Discreet Live Hero Slide Caption & Controls */}
            {heroSlides.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-black/45 backdrop-blur-md border border-white/12">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#DFB960] shrink-0">
                    Em cena
                  </span>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  {activeHeroSlide.property ? (
                    <button
                      type="button"
                      onClick={() =>
                        activeHeroSlide.property && onSelectProperty(activeHeroSlide.property)
                      }
                      className="text-left min-w-0 group flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-200 hover:text-white transition-colors"
                    >
                      <span className="font-semibold truncate max-w-[32ch] sm:max-w-[46ch] group-hover:text-[#DFB960] transition-colors">
                        {activeHeroSlide.title}
                      </span>
                      {activeHeroSlide.subtitle && (
                        <span className="text-neutral-400 tabular-nums truncate">
                          ({activeHeroSlide.subtitle})
                        </span>
                      )}
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#DFB960] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </button>
                  ) : (
                    <span className="text-xs text-neutral-300 truncate">{activeHeroSlide.title}</span>
                  )}
                </div>

                {heroSlides.length > 1 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-mono text-neutral-400 tabular-nums mr-1">
                      {String(safeHeroSlideIdx + 1).padStart(2, '0')} /{' '}
                      {String(heroSlides.length).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setHeroSlideIdx(
                          (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
                        )
                      }
                      aria-label="Imóvel anterior no fundo"
                      className="w-8 h-8 rounded-full border border-white/20 bg-white/8 text-white flex items-center justify-center hover:border-[#DFB960] hover:text-[#DFB960] transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length)}
                      aria-label="Próximo imóvel no fundo"
                      className="w-8 h-8 rounded-full border border-white/20 bg-white/8 text-white flex items-center justify-center hover:border-[#DFB960] hover:text-[#DFB960] transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Verified Identity Strip (full-width row below hero) */}
            <div className="mt-10 pt-7 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-neutral-400">Perfil Oficial</p>
                <p className="mt-1 text-sm font-semibold text-white">{settings.instagramHandle}</p>
              </div>
              <div>
                <p className="text-xs text-neutral-400">Carteira Ativa</p>
                <p className="mt-1 text-sm font-semibold text-white tabular-nums">
                  {properties.length} imóveis publicados
                </p>
              </div>
              <div>
                <p className="text-xs text-neutral-400">Corretor Responsável</p>
                <p className="mt-1 text-sm font-semibold text-white">André Brasileiro</p>
              </div>
              <div>
                <p className="text-xs text-neutral-400">WhatsApp Comercial</p>
                <a
                  href={settings.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#DFB960] hover:text-white tabular-nums transition-colors"
                >
                  {settings.whatsappNumber}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ARCHITECTURAL MARQUEE DIVIDER */}
        <ArchitecturalMarquee
          items={[
            'Família Brasileiro Imóveis',
            settings.region,
            `${properties.length} oportunidades com álbum completo`,
            'Casas em Condomínio Fechado',
            'Apartamentos e Casas Térreas',
            'Chácaras e Terrenos Selecionados',
            settings.instagramHandle,
          ]}
        />

        {/* 2. DESTAQUES EM CENA — ASYMMETRIC ARCHITECTURAL BENTO SHOWCASE */}
        {featuredProperties.length > 0 && (
          <section id="destaques" className="py-16 lg:py-22 bg-[#0E1015] text-white border-b border-neutral-800">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <CinematicReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-medium text-[#DFB960]">Curadoria em Cena</p>
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-white text-balance leading-tight">
                    Imóveis selecionados com álbum fotográfico completo
                  </h2>
                </div>
                <LuxuryButton
                  onClick={() =>
                    document.getElementById('oportunidades')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  variant="gold"
                  className="!px-5 !py-2.5 !text-xs"
                >
                  Ver catálogo completo ({properties.length})
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </LuxuryButton>
              </CinematicReveal>

              <div className="grid lg:grid-cols-12 gap-6 items-stretch">
                {featuredProperties[0] && (
                  <CinematicReveal className="lg:col-span-7 flex">
                    <SpotlightCard className="w-full bg-[#151821] border border-neutral-800 rounded-3xl overflow-hidden group">
                      <button
                        type="button"
                        onClick={() => onSelectProperty(featuredProperties[0])}
                        className="w-full h-full flex flex-col justify-between text-left"
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
                          <PropertyImage
                            prop={featuredProperties[0]}
                            watermarkMode="detail"
                            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                          />
                        </div>
                        <div className="p-6 sm:p-8 space-y-3">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-400">
                            <span className="font-semibold text-[#DFB960]">
                              {PROPERTY_TYPE_LABELS[featuredProperties[0].propertyType] || 'Destaque'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{featuredProperties[0].city}</span>
                            {featuredProperties[0].code && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  Cód. {featuredProperties[0].code}
                                </span>
                              </>
                            )}
                            {(featuredProperties[0].galleryUrls?.length || 0) > 1 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-[#DFB960] tabular-nums">
                                  <Images className="w-3.5 h-3.5" />
                                  {featuredProperties[0].galleryUrls?.length} fotos
                                </span>
                              </>
                            )}
                          </div>
                          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                            <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-snug group-hover:text-[#DFB960] transition-colors">
                              {featuredProperties[0].title}
                            </h3>
                            {featuredProperties[0].priceLabel && (
                              <span className="text-xl font-bold text-[#DFB960] tabular-nums shrink-0">
                                {featuredProperties[0].priceLabel}
                              </span>
                            )}
                          </div>
                          {featuredProperties[0].description && (
                            <p className="text-sm text-neutral-300 line-clamp-2 leading-relaxed">
                              {featuredProperties[0].description}
                            </p>
                          )}
                        </div>
                      </button>
                    </SpotlightCard>
                  </CinematicReveal>
                )}

                <div className="lg:col-span-5 flex flex-col gap-6">
                  {featuredProperties.slice(1, 3).map((item, idx) => (
                    <CinematicReveal key={item.id} delay={0.08 * (idx + 1)} className="flex-1 flex">
                      <SpotlightCard className="w-full bg-[#151821] border border-neutral-800 rounded-3xl overflow-hidden group">
                        <button
                          type="button"
                          onClick={() => onSelectProperty(item)}
                          className="w-full h-full grid sm:grid-cols-12 items-stretch text-left"
                        >
                          <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-black overflow-hidden">
                            <PropertyImage
                              prop={item}
                              watermarkMode="card"
                              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                            />
                          </div>
                          <div className="sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-3">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-400">
                                <span className="font-semibold text-[#DFB960]">
                                  {PROPERTY_TYPE_LABELS[item.propertyType] || 'Imóvel'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{item.city}</span>
                                {item.code && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono tabular-nums">Cód. {item.code}</span>
                                  </>
                                )}
                              </div>
                              <h3 className="font-display text-xl font-bold text-white leading-snug line-clamp-2 group-hover:text-[#DFB960] transition-colors">
                                {item.title}
                              </h3>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                              <span className="text-base font-bold text-[#DFB960] tabular-nums">
                                {item.priceLabel || 'Consultar'}
                              </span>
                              <span className="text-xs text-neutral-300 inline-flex items-center gap-1 group-hover:text-white">
                                Abrir álbum ({item.galleryUrls?.length || 1})
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </span>
                            </div>
                          </div>
                        </button>
                      </SpotlightCard>
                    </CinematicReveal>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 3. ATUAÇÃO E SERVIÇOS CONFIRMADOS */}
        <section id="atuacao" className="py-16 lg:py-24 bg-white border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <CinematicReveal className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#9A7422]">
                    Atuação verificada em Itupeva e Região
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0A0B0E] text-balance">
                    Assessoria exclusiva para conquistar seu imóvel no interior paulista
                  </h2>
                  <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                    Cada frente de atendimento reflete a operação real da {settings.brandName}:
                    curadoria de casas em condomínio, residências térreas e lotes selecionados em
                    Itupeva, com acompanhamento transparente em toda a negociação.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2">
                  <ParallaxFrame
                    offset={16}
                    className="group aspect-[4/3] rounded-2xl border border-neutral-200 bg-neutral-100"
                  >
                    <img
                      src="/src/assets/images/advisory_living_interior_1796333767493.jpg"
                      alt="Interior residencial iluminado com pé-direito alto"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover scale-110 transition-transform duration-700 group-hover:scale-115"
                    />
                  </ParallaxFrame>
                  <ParallaxFrame
                    offset={22}
                    className="group aspect-[4/3] rounded-2xl border border-neutral-200 bg-neutral-100"
                  >
                    <img
                      src="/src/assets/images/region_green_condominium_1796333767662.jpg"
                      alt="Condomínios residenciais cercados por área verde em Itupeva"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover scale-110 transition-transform duration-700 group-hover:scale-115"
                    />
                  </ParallaxFrame>
                </div>
              </CinematicReveal>

              <div className="lg:col-span-7 divide-y divide-neutral-200 border-t border-b border-neutral-200">
                {services.map((srv, idx) => (
                  <CinematicReveal
                    key={srv.id}
                    delay={idx * 0.05}
                    className="py-7 first:pt-6 last:pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 max-w-xl">
                      <h3 className="text-lg font-semibold text-[#0A0B0E]">
                        {String(idx + 1).padStart(2, '0')}. {srv.title}
                      </h3>
                      <p className="text-sm text-neutral-600 leading-relaxed">{srv.summary}</p>
                      {srv.region && <p className="text-xs text-neutral-500">{srv.region}</p>}
                    </div>
                    <LuxuryButton
                      href={settings.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="outline"
                      className="!px-4 !py-2 !text-xs shrink-0"
                    >
                      Consultar
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </LuxuryButton>
                  </CinematicReveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. OPORTUNIDADES / CATÁLOGO REAL */}
        <section id="oportunidades" className="py-16 lg:py-24 border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-medium text-[#9A7422] tabular-nums">
                  Carteira Oficial · {properties.length} imóveis cadastrados
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0A0B0E] text-balance">
                  Oportunidades publicadas pela Família Brasileiro
                </h2>
                <p className="text-sm text-neutral-600">
                  Catálogo completo com código, álbum de fotos protegido, descrição detalhada e valores
                  atualizados em Itupeva, Jundiaí e região.
                </p>
              </div>

              {properties.length > 0 && (
                <div className="flex flex-col sm:flex-row flex-wrap gap-3 w-full lg:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por nome, código ou bairro..."
                      aria-label="Buscar imóveis"
                      className="w-full pl-10 pr-8 py-2.5 text-xs bg-white border border-neutral-300 rounded-full focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Limpar busca"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#0A0B0E]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    aria-label="Filtrar por cidade"
                    className="px-4 py-2.5 text-xs bg-white border border-neutral-300 rounded-full text-[#0A0B0E] font-medium focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                  >
                    <option value="all">Todas as cidades ({properties.length})</option>
                    {availableCities.map(([city, count]) => (
                      <option key={city} value={city}>
                        {city} ({count})
                      </option>
                    ))}
                  </select>

                  <div className="relative">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={sortOrder}
                      onChange={(e) =>
                        setSortOrder(e.target.value as 'default' | 'price_asc' | 'price_desc')
                      }
                      aria-label="Ordenar imóveis"
                      className="pl-9 pr-4 py-2.5 text-xs bg-white border border-neutral-300 rounded-full text-[#0A0B0E] font-medium focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                    >
                      <option value="default">Ordem do catálogo</option>
                      <option value="price_asc">Menor valor</option>
                      <option value="price_desc">Maior valor</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {properties.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-neutral-200/70 rounded-3xl sm:rounded-full">
                  {(
                    [
                      ['all', 'Todos'],
                      ['casa_condominio', 'Condomínio'],
                      ['casa_terrea', 'Térreas'],
                      ['sobrado', 'Sobrados'],
                      ['apartamento', 'Apartamentos'],
                      ['terreno', 'Terrenos'],
                      ['chacara', 'Chácaras'],
                      ['comercial', 'Comercial'],
                    ] as const
                  )
                    .filter(([value]) => value === 'all' || (typeCounts[value] || 0) > 0)
                    .map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setPropertyFilter(value)}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          propertyFilter === value
                            ? 'bg-[#0A0B0E] text-white shadow-sm'
                            : 'text-neutral-700 hover:text-[#0A0B0E]'
                        }`}
                      >
                        {label} ({typeCounts[value] || 0})
                      </button>
                    ))}
                </div>

                <p className="text-xs text-neutral-500 tabular-nums shrink-0">
                  Exibindo {paginatedProperties.length} de {filteredProperties.length} imóveis
                </p>
              </div>
            )}

            {paginatedProperties.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {paginatedProperties.map((prop) => (
                    <PropertyCatalogCard
                      key={prop.id}
                      prop={prop}
                      onSelectProperty={onSelectProperty}
                      onInquiryOnProperty={handleInquiryOnProperty}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200/80">
                    <p className="text-xs text-neutral-600 tabular-nums">
                      Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> (
                      {filteredProperties.length} imóveis)
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => goToPage(currentPage - 1)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full border border-neutral-300 bg-white text-xs font-medium text-[#0A0B0E] hover:border-[#0A0B0E] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Anterior
                      </button>

                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(
                          (page) =>
                            page === 1 ||
                            page === totalPages ||
                            Math.abs(page - currentPage) <= 2
                        )
                        .map((page, index, arr) => {
                          const prevPage = arr[index - 1];
                          const needsEllipsis = prevPage !== undefined && page - prevPage > 1;
                          return (
                            <span key={page} className="inline-flex items-center gap-1.5">
                              {needsEllipsis && (
                                <span className="px-1.5 text-xs text-neutral-400">...</span>
                              )}
                              <button
                                type="button"
                                onClick={() => goToPage(page)}
                                className={`w-9 h-9 rounded-full text-xs font-semibold tabular-nums transition-colors ${
                                  page === currentPage
                                    ? 'bg-[#0A0B0E] text-white'
                                    : 'bg-white border border-neutral-300 text-neutral-700 hover:border-[#0A0B0E]'
                                }`}
                              >
                                {page}
                              </button>
                            </span>
                          );
                        })}

                      <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => goToPage(currentPage + 1)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full border border-neutral-300 bg-white text-xs font-medium text-[#0A0B0E] hover:border-[#0A0B0E] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                      >
                        Próxima
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : properties.length > 0 ? (
              <div className="bg-white border border-neutral-200 rounded-3xl p-8 text-center space-y-4">
                <p className="text-sm font-semibold text-[#0A0B0E]">
                  Nenhum imóvel encontrado para os filtros aplicados.
                </p>
                <p className="text-xs text-neutral-500">
                  Limpe a busca ou altere a cidade e a categoria para visualizar toda a carteira.
                </p>
                <LuxuryButton
                  onClick={() => {
                    setPropertyFilter('all');
                    setCityFilter('all');
                    setSearchQuery('');
                    setHeroSearchInput('');
                    setSortOrder('default');
                  }}
                  variant="outline"
                >
                  Mostrar todos os {properties.length} imóveis
                </LuxuryButton>
              </div>
            ) : (
              <SpotlightCard className="bg-white border border-neutral-200 rounded-3xl p-8 sm:p-10">
                <div className="grid lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-3">
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0B0E]">
                      Atendimento sob medida para imóveis em Itupeva e Região
                    </h3>
                    <p className="text-sm text-neutral-600 leading-relaxed max-w-2xl">
                      Nosso catálogo digital exibe exclusivamente imóveis cadastrados e aprovados
                      pela equipe. Para consultar disponibilidade imediata em condomínios como{' '}
                      <strong>Gran Ville São Venâncio</strong>, <strong>Condomínio Morro Alto</strong> ou
                      lotes no <strong>Jardim Brasil</strong>, fale diretamente com{' '}
                      <strong>André Brasileiro</strong>.
                    </p>
                  </div>
                  <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
                    <LuxuryButton
                      href={settings.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="gold"
                      className="w-full"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Consultar disponibilidade no WhatsApp
                    </LuxuryButton>
                    <LuxuryButton
                      onClick={() => setShowAuditModal(true)}
                      variant="outline"
                      className="w-full"
                    >
                      Ver auditoria oficial do perfil
                    </LuxuryButton>
                  </div>
                </div>
              </SpotlightCard>
            )}
          </div>
        </section>

        {/* 4. INSTAGRAM — @vemcombrasileiro */}
        <section id="instagram" className="py-16 lg:py-24 bg-white border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-medium text-[#9A7422]">
                  Instagram Oficial · {settings.instagramHandle}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0A0B0E] text-balance">
                  Publicações do nosso Instagram
                </h2>
                <p className="text-sm text-neutral-600">
                  Acompanhe novidades, lançamentos e imóveis selecionados diretamente no perfil{' '}
                  {settings.instagramHandle}.
                </p>
              </div>

              <LuxuryButton
                href={OFFICIAL_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                variant="outline"
                className="!px-5 !py-2.5 !text-xs"
              >
                <Instagram className="w-4 h-4 text-[#9A7422]" />
                Seguir {settings.instagramHandle}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </LuxuryButton>
            </div>

            {instagramMedia.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                {instagramMedia.map((item) => (
                  <InstagramMediaCard key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <div className="bg-[#0A0B0E] text-[#FAF9F6] rounded-3xl p-8 sm:p-12 grid lg:grid-cols-12 gap-8 items-center shadow-[0_24px_60px_-20px_rgba(10,11,14,0.45)]">
                <div className="lg:col-span-8 space-y-5">
                  <div className="text-xs text-neutral-400 flex items-center gap-2">
                    <span>Perfil Oficial:</span>
                    <span className="font-semibold text-[#DFB960]">
                      {settings.instagramHandle}
                    </span>
                  </div>
                  <p className="font-display text-2xl sm:text-4xl font-semibold text-white leading-snug text-balance">
                    {INSTAGRAM_EMPTY_MESSAGE}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-4">
                    <LuxuryButton
                      href={OFFICIAL_INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="gold"
                    >
                      <Instagram className="w-4 h-4" />
                      Acessar instagram.com/vemcombrasileiro
                      <ExternalLink className="w-3.5 h-3.5" />
                    </LuxuryButton>
                    <button
                      type="button"
                      onClick={() => setShowAuditModal(true)}
                      className="text-xs font-medium text-neutral-300 underline underline-offset-4 hover:text-[#DFB960] transition-colors"
                    >
                      Consultar auditoria oficial do perfil
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <div className="rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-900 p-3">
                    <img
                      src={OFFICIAL_PROFILE_SCREENSHOT}
                      alt="Captura oficial verificada do perfil @vemcombrasileiro"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-64 object-cover object-top rounded-xl"
                    />
                    <p className="mt-2.5 text-[11px] text-neutral-400 text-center">
                      Captura oficial verificada (@vemcombrasileiro)
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 5. GALERIA PRÓPRIA */}
        {galleries.length > 0 && (
          <section className="py-16 lg:py-20 border-b border-neutral-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#9A7422]">Acervo Institucional</p>
                <h2 className="font-display text-3xl font-bold text-[#0A0B0E]">
                  Galeria de fotos e vídeos
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {galleries.map((asset) => (
                  <SpotlightCard
                    key={asset.id}
                    className="bg-white border border-neutral-200 rounded-2xl overflow-hidden"
                  >
                    <div className="aspect-[4/3] bg-neutral-100">
                      {asset.mediaType === 'video' ? (
                        <video controls preload="metadata" className="w-full h-full object-cover" src={asset.url} />
                      ) : (
                        <img
                          src={asset.url}
                          alt={asset.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-4">
                      <p className="text-sm font-semibold text-[#0A0B0E]">{asset.title}</p>
                      <p className="text-xs text-neutral-500 mt-0.5">{asset.category}</p>
                    </div>
                  </SpotlightCard>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 6. DEPOIMENTOS AUTORIZADOS */}
        {testimonials.length > 0 && (
          <section className="py-16 lg:py-20 bg-white border-b border-neutral-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#9A7422]">Depoimentos Autorizados</p>
                <h2 className="font-display text-3xl font-bold text-[#0A0B0E]">
                  Experiências de clientes atendidos
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {testimonials.map((t) => (
                  <blockquote
                    key={t.id}
                    className="bg-[#F8F6F1] border border-neutral-200 rounded-2xl p-6 flex flex-col justify-between gap-4"
                  >
                    <p className="text-sm text-neutral-700 leading-relaxed">“{t.quote}”</p>
                    <footer className="text-xs text-neutral-500">
                      <span className="font-semibold text-[#0A0B0E]">{t.authorName}</span>
                      {t.contextLabel && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>{t.contextLabel}</span>
                        </>
                      )}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 7. CONTATO E LGPD */}
        <section id="contato" className="py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-12">
              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#9A7422]">Atendimento Direto</p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0A0B0E] text-balance">
                    Converse com a Família Brasileiro Imóveis
                  </h2>
                  <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                    Envie sua busca ou agende atendimento personalizado para conhecer oportunidades
                    em Itupeva e Região.
                  </p>
                </div>

                <div className="space-y-4 border-t border-neutral-200 pt-6 text-sm">
                  <div>
                    <p className="text-xs text-neutral-500">WhatsApp Comercial</p>
                    <a
                      href={settings.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0A0B0E] hover:text-[#9A7422] tabular-nums"
                    >
                      {settings.whatsappNumber}
                    </a>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Instagram Oficial</p>
                    <a
                      href={OFFICIAL_INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0A0B0E] hover:text-[#9A7422]"
                    >
                      {settings.instagramHandle}
                    </a>
                  </div>
                  {settings.contactEmail && (
                    <div>
                      <p className="text-xs text-neutral-500">E-mail Comercial</p>
                      <a
                        href={`mailto:${settings.contactEmail}`}
                        className="font-semibold text-[#0A0B0E] hover:text-[#9A7422]"
                      >
                        {settings.contactEmail}
                      </a>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-neutral-500">Região de Atendimento</p>
                    <p className="font-semibold text-[#0A0B0E]">{settings.region}</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleLeadSubmit}
                  className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 space-y-5 shadow-[0_18px_45px_-25px_rgba(10,11,14,0.16)]"
                >
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div className="space-y-1.5">
                      <label htmlFor="lead-name" className="block text-xs font-semibold text-[#0A0B0E]">
                        Nome completo *
                      </label>
                      <input
                        id="lead-name"
                        type="text"
                        required
                        maxLength={VALIDATION_LIMITS.leadNameMax}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Seu nome"
                        className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="lead-phone" className="block text-xs font-semibold text-[#0A0B0E]">
                        WhatsApp ou Telefone *
                      </label>
                      <input
                        id="lead-phone"
                        type="tel"
                        required
                        maxLength={VALIDATION_LIMITS.leadPhoneMax}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(11) 90000-0000"
                        className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div className="space-y-1.5">
                      <label htmlFor="lead-email" className="block text-xs font-semibold text-[#0A0B0E]">
                        E-mail (opcional)
                      </label>
                      <input
                        id="lead-email"
                        type="email"
                        maxLength={VALIDATION_LIMITS.emailMax}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="voce@exemplo.com"
                        className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="lead-interest" className="block text-xs font-semibold text-[#0A0B0E]">
                        Interesse principal *
                      </label>
                      <select
                        id="lead-interest"
                        value={interest}
                        onChange={(e) => setInterest(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                      >
                        <option value="Casas em Condomínio em Itupeva">Casas em Condomínio em Itupeva</option>
                        <option value="Casa Térrea">Casa Térrea</option>
                        <option value="Terreno / Lote Residencial">Terreno / Lote Residencial</option>
                        <option value="Financiamento, Permuta ou Transferência">
                          Financiamento, Permuta ou Transferência
                        </option>
                        <option value="Outro atendimento">Outro atendimento</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="lead-message" className="block text-xs font-semibold text-[#0A0B0E]">
                      Detalhes do que procura
                    </label>
                    <textarea
                      id="lead-message"
                      rows={4}
                      maxLength={VALIDATION_LIMITS.leadMessageMax}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Conte se prefere condomínio fechado, terreno plano, região de Itupeva ou previsão de visita."
                      className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
                    />
                  </div>

                  <label className="flex items-start gap-3 text-xs text-neutral-600 cursor-pointer">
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
                      className={`p-3.5 rounded-xl text-xs font-medium ${
                        leadFeedback.type === 'success'
                          ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                          : 'bg-red-50 text-red-900 border border-red-200'
                      }`}
                    >
                      {leadFeedback.text}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <LuxuryButton type="submit" disabled={submittingLead} variant="obsidian">
                      {submittingLead ? 'Enviando...' : 'Enviar solicitação'}
                    </LuxuryButton>
                    <a
                      href={settings.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#0A0B0E] hover:text-[#9A7422] underline underline-offset-4"
                    >
                      Preferir atendimento direto no WhatsApp
                    </a>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER WITH DISCREET ADMIN ACCESS */}
      <footer className="bg-[#0A0B0E] text-neutral-300 border-t border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <BrandMark size={48} />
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
              onClick={() => setLegalModal('privacy')}
              className="text-neutral-400 hover:text-white transition-colors"
            >
              Política de Privacidade (LGPD)
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="text-neutral-400 hover:text-white transition-colors"
            >
              Termos de Uso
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

      {showAuditModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Auditoria do perfil oficial"
        >
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#0A0B0E]">
                  Auditoria Oficial — {settings.instagramHandle}
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  Classificação rigorosa entre dados confirmados no perfil e itens aguardando conexão/confirmação.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="px-4 py-1.5 text-xs font-medium border border-neutral-200 rounded-full hover:bg-neutral-100"
              >
                Fechar
              </button>
            </div>

            <div className="divide-y divide-neutral-200 border-t border-b border-neutral-200">
              {auditItems.map((item) => (
                <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0A0B0E]">{item.label}</p>
                    <p className="text-xs text-neutral-600">{item.value}</p>
                  </div>
                  <span className="text-[11px] font-mono text-neutral-500 shrink-0">{item.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#0A0B0E]">
                {legalModal === 'privacy' ? 'Política de Privacidade e LGPD' : 'Termos de Uso'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-1.5 text-xs font-medium border border-neutral-200 rounded-full hover:bg-neutral-100"
              >
                Fechar
              </button>
            </div>
            {legalModal === 'privacy' ? (
              <div className="text-xs text-neutral-600 space-y-3 leading-relaxed">
                <p>
                  A <strong>{settings.brandName}</strong> coleta apenas os dados fornecidos voluntariamente no
                  formulário de contato mediante consentimento explícito, em conformidade com a Lei Geral de
                  Proteção de Dados (Lei nº 13.709/2018).
                </p>
                <p>
                  As informações são utilizadas exclusivamente para retorno comercial solicitado e não são
                  compartilhadas com terceiros. Solicitações de exclusão podem ser feitas pelo WhatsApp{' '}
                  {settings.whatsappNumber}.
                </p>
              </div>
            ) : (
              <div className="text-xs text-neutral-600 space-y-3 leading-relaxed">
                <p>
                  As informações divulgadas nesta plataforma refletem exclusivamente dados institucionais
                  confirmados da <strong>{settings.brandName}</strong> ({settings.instagramHandle}) e
                  publicações reais importadas mediante autorização oficial da Meta Graph API quando conectada.
                </p>
                <p>
                  Disponibilidade, condições comerciais e valores devem ser confirmados diretamente com o
                  corretor responsável antes de qualquer proposta formal.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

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
