import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AdminLoginModal } from './components/AdminLoginModal';
import { CinematicIntro } from './components/CinematicIntro';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PropertyDetailPage } from './components/PropertyDetailPage';
import { PublicHome } from './components/PublicHome';
import catalogPropertiesData from './data/catalogProperties.json';
import {
  DEFAULT_SITE_SETTINGS,
  INITIAL_AUDIT_ITEMS,
  INITIAL_CONFIRMED_SERVICES,
  INITIAL_SOCIAL_ACCOUNT,
} from './data/verifiedAudit';
import { fetchPublicFirestoreCollection } from './lib/firebase';
import type {
  GalleryAsset,
  InstagramAuditItem,
  InstagramMediaItem,
  PropertyListing,
  ServiceItem,
  SiteSettings,
  SocialAccountStatus,
  TestimonialItem,
} from './types/domain';

const AdminPanel = lazy(() => import('./components/AdminPanel'));

interface PublicBootstrapResponse {
  settings: SiteSettings;
  auditItems: InstagramAuditItem[];
  socialAccount: Pick<SocialAccountStatus, 'username' | 'connectionState' | 'lastSyncAt'>;
  instagramMedia: InstagramMediaItem[];
  properties: PropertyListing[];
  services: ServiceItem[];
  galleries: GalleryAsset[];
  testimonials: TestimonialItem[];
}

function readPropertySlugFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/imovel\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function AppShell() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [auditItems, setAuditItems] = useState<InstagramAuditItem[]>(INITIAL_AUDIT_ITEMS);
  const [socialAccount, setSocialAccount] = useState<
    Pick<SocialAccountStatus, 'username' | 'connectionState' | 'lastSyncAt'>
  >({
    username: INITIAL_SOCIAL_ACCOUNT.username,
    connectionState: INITIAL_SOCIAL_ACCOUNT.connectionState,
    lastSyncAt: INITIAL_SOCIAL_ACCOUNT.lastSyncAt,
  });
  const [instagramMedia, setInstagramMedia] = useState<InstagramMediaItem[]>([]);
  const [properties, setProperties] = useState<PropertyListing[]>(
    () => catalogPropertiesData as PropertyListing[]
  );
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_CONFIRMED_SERVICES);
  const [galleries, setGalleries] = useState<GalleryAsset[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);

  // Client-side routing for dedicated Property Detail Page (/imovel/:codeOrId)
  const [activePropertySlug, setActivePropertySlug] = useState<string | null>(() =>
    readPropertySlugFromUrl()
  );

  // Admin auth state held strictly in memory (never localStorage)
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [adminSession, setAdminSession] = useState<{ token: string; email: string } | null>(null);
  const [viewMode, setViewMode] = useState<'public' | 'admin'>('public');

  // Cinematic Intro (runs on every fresh page load)
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (readPropertySlugFromUrl()) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return true;
  });

  const loadPublicData = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap');
      if (res.ok) {
        const data = (await res.json()) as PublicBootstrapResponse;
        setSettings(data.settings);
        setAuditItems(data.auditItems);
        setSocialAccount(data.socialAccount);
        setInstagramMedia(data.instagramMedia);
        setProperties(data.properties);
        setServices(data.services);
        setGalleries(data.galleries);
        setTestimonials(data.testimonials);
      }

      // Optionally enrich from Firestore public published collections if populated
      const [fsProps, fsIg] = await Promise.all([
        fetchPublicFirestoreCollection<PropertyListing>('properties'),
        fetchPublicFirestoreCollection<InstagramMediaItem>('instagramMedia'),
      ]);
      if (fsProps && fsProps.length > 0) {
        setProperties((prev) => {
          const map = new Map(prev.map((p) => [p.id, p]));
          for (const item of fsProps) {
            map.set(item.id, item);
          }
          return Array.from(map.values());
        });
      }
      if (fsIg && fsIg.length > 0) {
        setInstagramMedia((prev) => {
          const map = new Map(prev.map((m) => [m.igId, m]));
          for (const item of fsIg) {
            map.set(item.igId, item);
          }
          return Array.from(map.values());
        });
      }
    } catch {
      // Keep verified initial data on transient offline error
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setActivePropertySlug(readPropertySlugFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const activeProperty = useMemo(() => {
    if (!activePropertySlug) return null;
    return (
      properties.find((p) => p.id === activePropertySlug) ||
      properties.find((p) => p.code === activePropertySlug) ||
      null
    );
  }, [activePropertySlug, properties]);

  // Keep document title synchronized with current page or property detail
  useEffect(() => {
    if (activeProperty) {
      document.title = `${activeProperty.title}${
        activeProperty.code ? ` (Cód. ${activeProperty.code})` : ''
      } — ${settings.brandName}`;
      return;
    }
    if (settings.seoTitle) {
      document.title = settings.seoTitle;
    }
  }, [activeProperty, settings.brandName, settings.seoTitle]);

  const handleSelectProperty = useCallback((prop: PropertyListing) => {
    const slug = prop.id || prop.code || '';
    window.history.pushState(null, '', `/imovel/${encodeURIComponent(slug)}`);
    setActivePropertySlug(slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBackToCatalog = useCallback(() => {
    window.history.pushState(null, '', '/');
    setActivePropertySlug(null);
    setTimeout(() => {
      document.getElementById('oportunidades')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, []);

  const handleNavigateHomeSection = useCallback((sectionId?: string) => {
    if (window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    setActivePropertySlug(null);
    setTimeout(() => {
      if (sectionId) {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
  }, []);

  const handleOpenAdmin = () => {
    if (adminSession) {
      setViewMode('admin');
      return;
    }
    setShowLoginModal(true);
  };

  const handleAuthenticated = (token: string, email: string) => {
    setAdminSession({ token, email });
    setShowLoginModal(false);
    setViewMode('admin');
  };

  const handleLogout = () => {
    setAdminSession(null);
    setViewMode('public');
  };

  if (viewMode === 'admin' && adminSession) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F8F6F1] flex items-center justify-center text-sm text-neutral-600">
            Carregando painel administrativo...
          </div>
        }
      >
        <AdminPanel
          token={adminSession.token}
          adminEmail={adminSession.email}
          onExitToSite={() => setViewMode('public')}
          onLogout={handleLogout}
          onPublicDataChanged={() => void loadPublicData()}
        />
      </Suspense>
    );
  }

  return (
    <>
      {activeProperty ? (
        <PropertyDetailPage
          property={activeProperty}
          allProperties={properties}
          settings={settings}
          onBackToCatalog={handleBackToCatalog}
          onNavigateHomeSection={handleNavigateHomeSection}
          onSelectProperty={handleSelectProperty}
          onOpenAdmin={handleOpenAdmin}
        />
      ) : (
        <PublicHome
          settings={settings}
          auditItems={auditItems}
          socialAccount={socialAccount}
          instagramMedia={instagramMedia}
          properties={properties}
          services={services}
          galleries={galleries}
          testimonials={testimonials}
          onOpenAdmin={handleOpenAdmin}
          onSelectProperty={handleSelectProperty}
        />
      )}

      {showIntro && viewMode === 'public' && !activeProperty && (
        <CinematicIntro
          onComplete={() => {
            setShowIntro(false);
          }}
        />
      )}

      {showLoginModal && (
        <AdminLoginModal
          onClose={() => setShowLoginModal(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
