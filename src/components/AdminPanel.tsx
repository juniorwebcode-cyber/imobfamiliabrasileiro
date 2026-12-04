import {
  Activity,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Instagram,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquareQuote,
  Pencil,
  Phone,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { useCallback, useDeferredValue, useEffect, useMemo, useState, type FormEvent } from 'react';
import { OFFICIAL_INSTAGRAM_URL } from '../data/verifiedAudit';
import { saveSettingsToFirestore, signOutFirebase } from '../lib/firebase';
import {
  VALIDATION_LIMITS,
  type AiDraftItem,
  type AuditLogEntry,
  type InstagramAuditItem,
  type InstagramMediaItem,
  type InstagramSyncLog,
  type IntegrationDiagnostics,
  type LeadSubmission,
  type PropertyListing,
  type ServiceItem,
  type SiteSettings,
  type SocialAccountStatus,
  type TestimonialItem,
} from '../types/domain';
import { AdminPropertyStudio } from './AdminPropertyStudio';
import { BrandMark } from './BrandMark';
import { PROPERTY_TYPE_LABELS, PropertyImage } from './PropertyImage';
import { VercelBlobDropzone } from './VercelBlobDropzone';

interface AdminDashboardData {
  settings: SiteSettings;
  auditItems: InstagramAuditItem[];
  socialAccount: SocialAccountStatus;
  instagramMedia: InstagramMediaItem[];
  instagramSyncLogs: InstagramSyncLog[];
  properties: PropertyListing[];
  services: ServiceItem[];
  testimonials: TestimonialItem[];
  leads: LeadSubmission[];
  aiDrafts: AiDraftItem[];
  auditLogs: AuditLogEntry[];
  diagnostics: IntegrationDiagnostics;
}

type AdminTab =
  | 'overview'
  | 'instagram'
  | 'properties'
  | 'institutional'
  | 'leads'
  | 'testimonials'
  | 'ai'
  | 'diagnostics';

interface AdminPanelProps {
  token: string;
  adminEmail: string;
  onExitToSite: () => void;
  onLogout: () => void;
  onPublicDataChanged: () => void;
}

const CONNECTION_LABELS: Record<SocialAccountStatus['connectionState'], string> = {
  disconnected: 'Desconectado',
  connected: 'Conectado (OAuth válido)',
  token_expired: 'Token expirado',
  permission_error: 'Permissão insuficiente',
  rate_limited: 'Limite de API atingido',
  auth_error: 'Erro de autenticação',
};

export default function AdminPanel({
  token,
  adminEmail,
  onExitToSite,
  onLogout,
  onPublicDataChanged,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states
  const [settingsForm, setSettingsForm] = useState<SiteSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Property studio & filter states
  const [showPropertyStudio, setShowPropertyStudio] = useState(false);
  const [editingProperty, setEditingProperty] = useState<PropertyListing | null>(null);
  const [confirmDeletePropId, setConfirmDeletePropId] = useState<string | null>(null);
  const [propSearch, setPropSearch] = useState('');
  const [propTypeFilter, setPropTypeFilter] = useState<'all' | PropertyListing['propertyType']>('all');
  const [propStatusFilter, setPropStatusFilter] = useState<'all' | 'published' | 'hidden' | 'featured'>('all');
  const [propPage, setPropPage] = useState(1);

  // Service creation form
  const [srvTitle, setSrvTitle] = useState('');
  const [srvSummary, setSrvSummary] = useState('');

  // Leads CRM & Real-Time Capture states
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'all' | LeadSubmission['status']>('all');
  const [leadOriginFilter, setLeadOriginFilter] = useState<'all' | LeadSubmission['origin']>('all');
  const [copiedLeadId, setCopiedLeadId] = useState<string | null>(null);
  const [showManualLeadForm, setShowManualLeadForm] = useState(false);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [newLeadInterest, setNewLeadInterest] = useState('');
  const [newLeadMessage, setNewLeadMessage] = useState('');
  const [newLeadLgpd, setNewLeadLgpd] = useState(true);
  const [savingNewLead, setSavingNewLead] = useState(false);

  // Testimonial form
  const [testAuthor, setTestAuthor] = useState('');
  const [testContext, setTestContext] = useState('');
  const [testQuote, setTestQuote] = useState('');
  const [testAuthorized, setTestAuthorized] = useState(false);

  // AI assistant form
  const [aiTargetType, setAiTargetType] =
    useState<AiDraftItem['targetType']>('institutional_text');
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Instagram sync & Blob diagnostic states
  const [syncingIg, setSyncingIg] = useState(false);
  const [checkingBlob, setCheckingBlob] = useState(false);
  const [blobStatusNote, setBlobStatusNote] = useState<string | null>(null);

  const deferredPropSearch = useDeferredValue(propSearch);
  const deferredLeadSearch = useDeferredValue(leadSearch);

  const filteredAdminProperties = useMemo(() => {
    const list = data?.properties || [];
    const q = deferredPropSearch.trim().toLowerCase();
    return list.filter((p) => {
      if (propTypeFilter !== 'all' && p.propertyType !== propTypeFilter) return false;
      if (propStatusFilter === 'published' && !p.published) return false;
      if (propStatusFilter === 'hidden' && p.published) return false;
      if (propStatusFilter === 'featured' && !p.featured) return false;
      if (q) {
        const hay = `${p.code || ''} ${p.title} ${p.city} ${p.neighborhood} ${p.priceLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.properties, deferredPropSearch, propTypeFilter, propStatusFilter]);

  const filteredLeads = useMemo(() => {
    const list = data?.leads || [];
    const q = deferredLeadSearch.trim().toLowerCase();
    return list.filter((l) => {
      if (leadStatusFilter !== 'all' && l.status !== leadStatusFilter) return false;
      if (leadOriginFilter !== 'all' && l.origin !== leadOriginFilter) return false;
      if (q) {
        const hay = `${l.name} ${l.phone} ${l.email} ${l.interest} ${l.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.leads, deferredLeadSearch, leadStatusFilter, leadOriginFilter]);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const json = (await res.json()) as AdminDashboardData;
      setData(json);
      setSettingsForm(json.settings);
    } catch {
      setBanner({ type: 'error', text: 'Não foi possível carregar os dados do painel.' });
    } finally {
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  // Listen for Meta OAuth popup callback postMessage
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (
        !origin.endsWith('.run.app') &&
        !origin.endsWith('.vercel.app') &&
        !origin.includes('localhost') &&
        origin !== window.location.origin
      ) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setBanner({
          type: 'success',
          text: `Instagram @${event.data.username || 'vemcombrasileiro'} conectado e sincronizado com sucesso.`,
        });
        void fetchDashboard();
        onPublicDataChanged();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setBanner({
          type: 'error',
          text: event.data.message || 'Não foi possível concluir a autorização do Instagram.',
        });
        void fetchDashboard();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [fetchDashboard, onPublicDataChanged]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(settingsForm),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; settings?: SiteSettings };
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Erro ao salvar configurações.');
      }
      if (json.settings) {
        void saveSettingsToFirestore(json.settings as unknown as Record<string, unknown>).catch(() => {
          // Optional Firestore mirror when signed into Firebase Google Auth
        });
      }
      setBanner({ type: 'success', text: 'Configurações atualizadas com sucesso.' });
      await fetchDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao salvar.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleConnectInstagram = async () => {
    setBanner(null);
    try {
      const res = await fetch('/api/instagram/oauth/url', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { ok?: boolean; url?: string; message?: string; redirectUri?: string };
      if (!res.ok || !json.url) {
        setBanner({
          type: 'error',
          text: json.message || 'Configure META_APP_ID e META_APP_SECRET antes de conectar.',
        });
        return;
      }
      const popup = window.open(json.url, 'meta_oauth_popup', 'width=640,height=740');
      if (!popup) {
        setBanner({
          type: 'error',
          text: 'O navegador bloqueou a janela de autorização. Libere pop-ups para este site.',
        });
      }
    } catch {
      setBanner({ type: 'error', text: 'Falha ao iniciar fluxo OAuth oficial da Meta.' });
    }
  };

  const handleSyncInstagram = async () => {
    setSyncingIg(true);
    setBanner(null);
    try {
      const res = await fetch('/api/instagram/sync', {
        method: 'POST',
        headers: authHeaders(),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setBanner({ type: 'error', text: json.error || 'Sincronização retornou erro.' });
      } else {
        setBanner({ type: 'success', text: 'Sincronização oficial do Instagram concluída.' });
      }
      await fetchDashboard();
      onPublicDataChanged();
    } catch {
      setBanner({ type: 'error', text: 'Falha de comunicação ao sincronizar Instagram.' });
    } finally {
      setSyncingIg(false);
    }
  };

  const handleDisconnectInstagram = async () => {
    await fetch('/api/instagram/disconnect', {
      method: 'POST',
      headers: authHeaders(),
    });
    setBanner({ type: 'success', text: 'Conta do Instagram desconectada.' });
    await fetchDashboard();
    onPublicDataChanged();
  };

  const handleToggleIgMedia = async (item: InstagramMediaItem, patch: Partial<Pick<InstagramMediaItem, 'visible' | 'featured'>>) => {
    await fetch(`/api/instagram/media/${item.id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify(patch),
    });
    await fetchDashboard();
    onPublicDataChanged();
  };

  const handleToggleProperty = async (prop: PropertyListing, patch: Partial<PropertyListing>) => {
    await fetch(`/api/admin/properties/${prop.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(patch),
    });
    await fetchDashboard();
    onPublicDataChanged();
  };

  const handleDeleteProperty = async (id: string) => {
    await fetch(`/api/admin/properties/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (editingProperty?.id === id) {
      setEditingProperty(null);
      setShowPropertyStudio(false);
    }
    setConfirmDeletePropId(null);
    setBanner({ type: 'success', text: 'Imóvel removido do catálogo.' });
    await fetchDashboard();
    onPublicDataChanged();
  };

  const handleCreateService = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/services', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ title: srvTitle, summary: srvSummary }),
    });
    if (res.ok) {
      setSrvTitle('');
      setSrvSummary('');
      setBanner({ type: 'success', text: 'Serviço adicionado.' });
      await fetchDashboard();
      onPublicDataChanged();
    }
  };

  const handleDeleteService = async (id: string) => {
    await fetch(`/api/admin/services/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await fetchDashboard();
    onPublicDataChanged();
  };

  const handleAddTestimonial = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await fetch('/api/admin/testimonials', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        authorName: testAuthor,
        contextLabel: testContext,
        quote: testQuote,
        authorized: testAuthorized,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; message?: string };
    if (!res.ok || !json.ok) {
      setBanner({ type: 'error', text: json.message || 'Erro ao cadastrar depoimento.' });
      return;
    }
    setTestAuthor('');
    setTestContext('');
    setTestQuote('');
    setTestAuthorized(false);
    setBanner({ type: 'success', text: 'Depoimento autorizado publicado.' });
    await fetchDashboard();
    onPublicDataChanged();
  };

  const handleDeleteTestimonial = async (id: string) => {
    await fetch(`/api/admin/testimonials/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await fetchDashboard();
    onPublicDataChanged();
  };

  const handleLeadStatus = async (id: string, status: LeadSubmission['status']) => {
    await fetch(`/api/admin/leads/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    await fetchDashboard();
  };

  const handleDeleteLead = async (id: string) => {
    await fetch(`/api/admin/leads/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await fetchDashboard();
  };

  const handleCopyLeadPhone = async (leadId: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedLeadId(leadId);
      setTimeout(() => setCopiedLeadId(null), 2000);
    } catch {
      // Ignore clipboard fallback
    }
  };

  const handleCreateManualLead = async (e: FormEvent) => {
    e.preventDefault();
    setSavingNewLead(true);
    setBanner(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newLeadName,
          phone: newLeadPhone,
          email: newLeadEmail,
          interest: newLeadInterest,
          message: newLeadMessage,
          propertyId: '',
          lgpdConsent: newLeadLgpd,
          origin: 'public_form',
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Não foi possível registrar o contato.');
      }
      setNewLeadName('');
      setNewLeadPhone('');
      setNewLeadEmail('');
      setNewLeadInterest('');
      setNewLeadMessage('');
      setNewLeadLgpd(true);
      setShowManualLeadForm(false);
      setBanner({ type: 'success', text: 'Lead registrado na fila de atendimento.' });
      await fetchDashboard();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao registrar contato.',
      });
    } finally {
      setSavingNewLead(false);
    }
  };

  const buildLeadWhatsappUrl = (lead: LeadSubmission) => {
    const digits = lead.phone.replace(/\D/g, '');
    const normalized = digits.startsWith('55') ? digits : digits.length >= 10 ? `55${digits}` : digits;
    const text = encodeURIComponent(
      `Olá ${lead.name}, tudo bem? Recebemos seu interesse em "${lead.interest}" pela Vem Com Brasileiro — Família Brasileiro Imóveis. Como podemos ajudar?`
    );
    return `https://wa.me/${normalized}?text=${text}`;
  };

  const handleGenerateAiDraft = async (e: FormEvent) => {
    e.preventDefault();
    setGeneratingAi(true);
    setBanner(null);
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ targetType: aiTargetType, prompt: aiPrompt }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Falha ao gerar rascunho.');
      }
      setAiPrompt('');
      setBanner({
        type: 'success',
        text: 'Rascunho gerado com assistência de IA e marcado como pendente de aprovação.',
      });
      await fetchDashboard();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Erro na IA.' });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleReviewAiDraft = async (id: string, status: 'approved' | 'rejected') => {
    await fetch(`/api/admin/ai-drafts/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    await fetchDashboard();
  };

  const handleCheckBlobStatus = async () => {
    setCheckingBlob(true);
    setBlobStatusNote(null);
    try {
      const res = await fetch('/api/blob/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as {
        configured?: boolean;
        reachable?: boolean;
        storeId?: string | null;
        message?: string;
      };
      setBlobStatusNote(
        json.message ||
          (json.reachable
            ? 'Vercel Blob conectado e operante.'
            : 'Storage Vercel Blob aguardando conexão.')
      );
      await fetchDashboard();
    } catch {
      setBlobStatusNote('Não foi possível consultar o status do Storage neste momento.');
    } finally {
      setCheckingBlob(false);
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Visão Geral & Auditoria', icon: LayoutDashboard },
    { id: 'instagram', label: 'Instagram Oficial', icon: Instagram },
    { id: 'properties', label: 'Imóveis & Oportunidades', icon: Building2 },
    { id: 'institutional', label: 'Textos & Serviços', icon: Settings },
    { id: 'leads', label: 'Leads & Captação 15s', icon: Users },
    { id: 'testimonials', label: 'Depoimentos Autorizados', icon: MessageSquareQuote },
    { id: 'ai', label: 'Assistente IA (Rascunhos)', icon: Bot },
    { id: 'diagnostics', label: 'SEO, Logs & Vercel', icon: Activity },
  ];

  const handleFullLogout = async () => {
    try {
      await signOutFirebase();
    } catch {
      // Ignore if logged in with server session only
    }
    onLogout();
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] flex items-center justify-center p-6">
        <div className="text-sm text-neutral-600">Carregando painel administrativo...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#141418] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#0A0B0E] text-neutral-300 border-b lg:border-b-0 lg:border-r border-neutral-800 shrink-0 flex flex-col justify-between">
        <div className="p-5 space-y-6">
          <div className="flex items-center gap-3">
            <BrandMark size={36} />
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-white truncate">
                {data.settings.brandName}
              </p>
              <p className="text-[11px] text-[#DFB960] truncate">{adminEmail}</p>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#C8A24B] text-[#0A0B0E] font-semibold'
                      : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-neutral-800 flex lg:flex-col gap-2">
          <button
            type="button"
            onClick={onExitToSite}
            className="flex-1 lg:w-full px-3.5 py-2 rounded-xl border border-neutral-700 text-xs font-medium text-neutral-200 hover:bg-white/10 transition-colors"
          >
            Ver Site Público
          </button>
          <button
            type="button"
            onClick={() => void handleFullLogout()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-neutral-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-xs text-neutral-500">
            Painel Administrativo /{' '}
            <span className="font-semibold text-[#0A0B0E]">
              {navItems.find((n) => n.id === tab)?.label}
            </span>
          </div>
          <a
            href={OFFICIAL_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#0A0B0E] hover:text-[#9A7422] inline-flex items-center gap-1 whitespace-nowrap"
          >
            {data.settings.instagramHandle}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full space-y-6">
          {banner && (
            <div
              role="status"
              className={`p-4 rounded-2xl text-xs font-medium border ${
                banner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-red-50 border-red-200 text-red-950'
              }`}
            >
              {banner.text}
            </div>
          )}

          {/* TAB: OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                  <p className="text-xs text-neutral-500">Imóveis cadastrados</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#0A0B0E]">
                    {data.properties.length}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500 tabular-nums">
                    {data.properties.filter((p) => p.published).length} publicados ·{' '}
                    {data.properties.filter((p) => p.featured).length} destaques
                  </p>
                </div>
                <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                  <p className="text-xs text-neutral-500">Captação Automática</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#0A0B0E]">
                    SLA 15s
                  </p>
                  <p className="mt-1 text-[11px] text-amber-700 font-medium">
                    Aguardando domínio principal · Google & Meta Ads
                  </p>
                </div>
                <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                  <p className="text-xs text-neutral-500">Leads recebidos</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#0A0B0E]">
                    {data.leads.length}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500 tabular-nums">
                    {data.leads.filter((l) => l.status === 'new').length} aguardando contato
                  </p>
                </div>
                <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                  <p className="text-xs text-neutral-500">Conexão Instagram</p>
                  <p className="mt-2 text-sm font-semibold text-[#0A0B0E]">
                    {CONNECTION_LABELS[data.socialAccount.connectionState]}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500 tabular-nums">
                    {data.instagramMedia.length} publicações importadas
                  </p>
                </div>
              </div>

              {/* Quick Admin Actions */}
              <div className="bg-[#0A0B0E] text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-neutral-800">
                <div>
                  <p className="text-xs text-[#DFB960] font-semibold">Central de Operações</p>
                  <h2 className="font-display text-2xl font-bold mt-0.5">
                    Gerencie imóveis completos, captação de leads em 15s e atendimento
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProperty(null);
                      setShowPropertyStudio(true);
                      setTab('properties');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#C8A24B] text-[#0A0B0E] text-xs font-bold hover:bg-[#DFB960] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Cadastrar imóvel completo
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('leads')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-white/25 text-white text-xs font-semibold hover:bg-white/10 transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#DFB960]" />
                    Leads & Captação 15s
                  </button>
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                  Auditoria Completa do Perfil {data.settings.instagramHandle}
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 text-neutral-500">
                        <th className="py-2.5 pr-4 font-semibold">Item Auditado</th>
                        <th className="py-2.5 pr-4 font-semibold">Classificação</th>
                        <th className="py-2.5 pr-4 font-semibold">Informação Levantada</th>
                        <th className="py-2.5 font-semibold">Fonte</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {data.auditItems.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3 pr-4 font-medium text-[#0A0B0E]">{item.label}</td>
                          <td className="py-3 pr-4 font-mono text-[11px]">{item.status}</td>
                          <td className="py-3 pr-4 text-neutral-700">{item.value}</td>
                          <td className="py-3 text-neutral-500">{item.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: INSTAGRAM OFFICIAL MODULE */}
          {tab === 'instagram' && (
            <div className="space-y-6">
              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                      INSTAGRAM — INTEGRAÇÃO OFICIAL
                    </h2>
                    <p className="text-xs text-neutral-600 mt-1">
                      Autorização OAuth oficial da Meta Graph API (Business/Creator vinculado a Página do Facebook).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleConnectInstagram()}
                      className="px-4 py-2.5 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
                    >
                      {data.socialAccount.connectionState === 'connected'
                        ? 'Reconectar Instagram'
                        : 'Conectar Instagram'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSyncInstagram()}
                      disabled={syncingIg}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-neutral-300 text-xs font-semibold text-[#0A0B0E] hover:border-[#0A0B0E] disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingIg ? 'animate-spin' : ''}`} />
                      {syncingIg ? 'Sincronizando...' : 'Sincronizar agora'}
                    </button>
                    {data.socialAccount.connectionState !== 'disconnected' && (
                      <button
                        type="button"
                        onClick={() => void handleDisconnectInstagram()}
                        className="px-4 py-2.5 rounded-full border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50"
                      >
                        Desconectar
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-neutral-100 text-xs">
                  <div>
                    <p className="text-neutral-500">Situação da conexão</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E]">
                      {CONNECTION_LABELS[data.socialAccount.connectionState]}
                    </p>
                  </div>
                  <div>
                    <p className="text-neutral-500">Usuário / Conta ID</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E]">
                      @{data.socialAccount.username || 'vemcombrasileiro'}{' '}
                      {data.socialAccount.igAccountId ? `(${data.socialAccount.igAccountId})` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-neutral-500">Última sincronização</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E] tabular-nums">
                      {data.socialAccount.lastSyncAt
                        ? new Date(data.socialAccount.lastSyncAt).toLocaleString('pt-BR')
                        : 'Nunca sincronizado'}
                    </p>
                  </div>
                  <div>
                    <p className="text-neutral-500">Importadas / Visíveis no site</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E] tabular-nums">
                      {data.instagramMedia.length} / {data.instagramMedia.filter((m) => m.visible).length}
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs bg-[#F8F6F1] p-4 rounded-xl border border-neutral-200">
                  <div>
                    <p className="font-semibold text-[#0A0B0E]">Permissões concedidas</p>
                    <p className="text-neutral-600 mt-0.5 font-mono">
                      {data.socialAccount.permissions.length > 0
                        ? data.socialAccount.permissions.join(', ')
                        : 'Nenhuma permissão OAuth ativa'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0A0B0E]">URL de Callback OAuth (Meta Console)</p>
                    <p className="text-neutral-600 mt-0.5 font-mono break-all">
                      {data.diagnostics.metaRedirectUri}
                    </p>
                  </div>
                </div>

                {data.socialAccount.lastError && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
                    <strong>Último erro registrado:</strong> {data.socialAccount.lastError}
                  </div>
                )}
              </div>

              {/* Imported Media Management */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-[#0A0B0E]">
                  Publicações Importadas ({data.instagramMedia.length})
                </h3>
                {data.instagramMedia.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    Nenhuma publicação importada ainda. Conecte a conta oficial da Meta para importar as mídias reais de @vemcombrasileiro.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {data.instagramMedia.map((m) => (
                      <div
                        key={m.id}
                        className="border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="aspect-video bg-neutral-100">
                            {(m.thumbnailUrl || m.mediaUrl) && (
                              <img
                                src={m.thumbnailUrl || m.mediaUrl}
                                alt={m.caption.slice(0, 60)}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="p-3.5 space-y-1.5">
                            <p className="text-[11px] font-mono text-neutral-500">
                              ID {m.igId} · {m.mediaType}
                            </p>
                            <p className="text-xs text-neutral-700 line-clamp-3">{m.caption}</p>
                          </div>
                        </div>
                        <div className="p-3 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleToggleIgMedia(m, { visible: !m.visible })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-neutral-200 hover:bg-neutral-100"
                          >
                            {m.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            {m.visible ? 'Visível' : 'Oculta'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleIgMedia(m, { featured: !m.featured })}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border ${
                              m.featured
                                ? 'border-[#C8A24B] bg-amber-50 text-[#9A7422]'
                                : 'border-neutral-200 text-neutral-600'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                            Destaque
                          </button>
                          <a
                            href={m.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-neutral-600 hover:text-[#0A0B0E]"
                            aria-label="Abrir original"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Sync Logs */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-3">
                <h3 className="text-base font-semibold text-[#0A0B0E]">Histórico de Sincronização</h3>
                {data.instagramSyncLogs.length === 0 ? (
                  <p className="text-xs text-neutral-500">Nenhuma execução registrada.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-neutral-200 text-neutral-500">
                          <th className="py-2 pr-4">Data</th>
                          <th className="py-2 pr-4">Status</th>
                          <th className="py-2 pr-4">Novas / Atualizadas</th>
                          <th className="py-2 pr-4">Responsável</th>
                          <th className="py-2">Mensagem</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {data.instagramSyncLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2.5 pr-4 tabular-nums">
                              {new Date(log.createdAt).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-2.5 pr-4 font-mono">{log.status}</td>
                            <td className="py-2.5 pr-4 tabular-nums">
                              {log.importedCount} / {log.updatedCount}
                            </td>
                            <td className="py-2.5 pr-4">{log.triggeredBy}</td>
                            <td className="py-2.5 text-neutral-600">{log.errorMessage || 'OK'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: PROPERTIES */}
          {tab === 'properties' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-neutral-200 rounded-2xl p-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                    Estúdio de Imóveis & Álbuns
                  </h2>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Cadastre novos imóveis completos ou edite ficha técnica, memorial, destaques e álbum de fotos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (showPropertyStudio && !editingProperty) {
                      setShowPropertyStudio(false);
                    } else {
                      setEditingProperty(null);
                      setShowPropertyStudio(true);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors shrink-0"
                >
                  {showPropertyStudio && !editingProperty ? (
                    'Recolher formulário'
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-[#DFB960]" />
                      Cadastrar Novo Imóvel Completo
                    </>
                  )}
                </button>
              </div>

              {(showPropertyStudio || editingProperty) && (
                <AdminPropertyStudio
                  token={token}
                  editingProperty={editingProperty}
                  blobConfigured={data.diagnostics.vercelBlobConfigured}
                  onCancelEdit={() => {
                    setEditingProperty(null);
                    setShowPropertyStudio(false);
                  }}
                  onSaved={async (msg) => {
                    setBanner({ type: 'success', text: msg });
                    setEditingProperty(null);
                    setShowPropertyStudio(false);
                    await fetchDashboard();
                    onPublicDataChanged();
                  }}
                  onError={(msg) => setBanner({ type: 'error', text: msg })}
                />
              )}

              {(() => {
                const filtered = filteredAdminProperties;
                const pageSize = 20;
                const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
                const safePage = Math.min(propPage, totalPages);
                const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

                return (
                  <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <h3 className="text-base font-semibold text-[#0A0B0E] tabular-nums">
                        Imóveis Cadastrados ({filtered.length} de {data.properties.length})
                      </h3>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="search"
                          value={propSearch}
                          onChange={(e) => {
                            setPropSearch(e.target.value);
                            setPropPage(1);
                          }}
                          placeholder="Buscar código, título ou cidade..."
                          className="px-3.5 py-2 text-xs border border-neutral-300 rounded-full sm:w-56"
                        />
                        <select
                          value={propTypeFilter}
                          onChange={(e) => {
                            setPropTypeFilter(e.target.value as 'all' | PropertyListing['propertyType']);
                            setPropPage(1);
                          }}
                          className="px-3 py-2 text-xs border border-neutral-300 rounded-full bg-white"
                        >
                          <option value="all">Todas as categorias</option>
                          <option value="casa_condominio">Casa em Condomínio</option>
                          <option value="casa_terrea">Casa Térrea</option>
                          <option value="sobrado">Sobrado</option>
                          <option value="apartamento">Apartamento</option>
                          <option value="terreno">Terreno</option>
                          <option value="chacara">Chácara</option>
                          <option value="comercial">Comercial</option>
                          <option value="outro">Outro</option>
                        </select>
                        <select
                          value={propStatusFilter}
                          onChange={(e) => {
                            setPropStatusFilter(
                              e.target.value as 'all' | 'published' | 'hidden' | 'featured'
                            );
                            setPropPage(1);
                          }}
                          className="px-3 py-2 text-xs border border-neutral-300 rounded-full bg-white"
                        >
                          <option value="all">Todos os status</option>
                          <option value="published">Publicados</option>
                          <option value="hidden">Ocultos</option>
                          <option value="featured">Destaques</option>
                        </select>
                      </div>
                    </div>

                    {pageItems.length === 0 ? (
                      <p className="text-xs text-neutral-500">Nenhum imóvel encontrado.</p>
                    ) : (
                      <>
                        <div className="divide-y divide-neutral-200">
                          {pageItems.map((prop) => {
                            const photoCount = prop.galleryUrls?.length || (prop.imageUrl ? 1 : 0);
                            return (
                              <div
                                key={prop.id}
                                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                              >
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <div className="w-20 h-14 rounded-xl bg-neutral-100 overflow-hidden shrink-0 border border-neutral-200">
                                    <PropertyImage
                                      prop={prop}
                                      watermarkMode="thumb"
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0 space-y-0.5">
                                    <p className="text-sm font-semibold text-[#0A0B0E] truncate">
                                      {prop.code ? `Cód. ${prop.code} · ` : ''}
                                      {prop.title}
                                    </p>
                                    <p className="text-xs text-neutral-500 truncate">
                                      {PROPERTY_TYPE_LABELS[prop.propertyType] || 'Imóvel'} ·{' '}
                                      {prop.priceLabel ? `${prop.priceLabel} · ` : ''}
                                      {prop.city} · {photoCount} {photoCount === 1 ? 'foto' : 'fotos'} ·{' '}
                                      <span
                                        className={
                                          prop.published ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'
                                        }
                                      >
                                        {prop.published ? 'Publicado' : 'Oculto'}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingProperty(prop);
                                      setShowPropertyStudio(true);
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A0B0E] text-white text-xs font-medium hover:bg-neutral-800"
                                  >
                                    <Pencil className="w-3 h-3 text-[#DFB960]" />
                                    Editar completo
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleToggleProperty(prop, { featured: !prop.featured })
                                    }
                                    title="Alternar destaque na Home"
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs ${
                                      prop.featured
                                        ? 'border-[#C8A24B] bg-amber-50 text-[#9A7422] font-semibold'
                                        : 'border-neutral-200 text-neutral-600 hover:border-neutral-400'
                                    }`}
                                  >
                                    <Star className="w-3 h-3" />
                                    {prop.featured ? 'Destaque' : 'Destacar'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleToggleProperty(prop, { published: !prop.published })
                                    }
                                    className="px-3 py-1.5 rounded-full border border-neutral-200 text-xs hover:bg-neutral-100"
                                  >
                                    {prop.published ? 'Ocultar' : 'Publicar'}
                                  </button>

                                  {confirmDeletePropId === prop.id ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteProperty(prop.id)}
                                        className="px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeletePropId(null)}
                                        className="px-2.5 py-1.5 rounded-full border border-neutral-200 text-xs"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePropId(prop.id)}
                                      aria-label="Excluir imóvel"
                                      className="p-2 rounded-full text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {totalPages > 1 && (
                          <div className="pt-4 border-t border-neutral-100 flex items-center justify-between text-xs">
                            <span className="text-neutral-500 tabular-nums">
                              Página {safePage} de {totalPages}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={safePage <= 1}
                                onClick={() => setPropPage((p) => Math.max(1, p - 1))}
                                className="px-3 py-1.5 rounded-full border border-neutral-200 disabled:opacity-40"
                              >
                                Anterior
                              </button>
                              <button
                                type="button"
                                disabled={safePage >= totalPages}
                                onClick={() => setPropPage((p) => Math.min(totalPages, p + 1))}
                                className="px-3 py-1.5 rounded-full border border-neutral-200 disabled:opacity-40"
                              >
                                Próxima
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB: INSTITUTIONAL & SERVICES */}
          {tab === 'institutional' && settingsForm && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveSettings}
                className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-5"
              >
                <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                  Informações Institucionais & Identidade Visual
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Nome da Marca</label>
                    <input
                      value={settingsForm.brandName}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, brandName: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Região de Atuação</label>
                    <input
                      value={settingsForm.region}
                      onChange={(e) => setSettingsForm({ ...settingsForm, region: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">WhatsApp Comercial</label>
                    <input
                      value={settingsForm.whatsappNumber}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Link WhatsApp (wa.me)</label>
                    <input
                      value={settingsForm.whatsappUrl}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, whatsappUrl: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">E-mail Comercial</label>
                    <input
                      value={settingsForm.contactEmail}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, contactEmail: e.target.value })
                      }
                      placeholder="contato@familiabrasileiro.com.br"
                      className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">CRECI (opcional)</label>
                    <input
                      value={settingsForm.creci}
                      onChange={(e) => setSettingsForm({ ...settingsForm, creci: e.target.value })}
                      placeholder="CRECI-SP ..."
                      className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Título Principal (Hero)</label>
                  <input
                    value={settingsForm.heroTitle}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroTitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Subtítulo (Hero)</label>
                  <textarea
                    rows={2}
                    value={settingsForm.heroSubtitle}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroSubtitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Biografia Exibida</label>
                  <textarea
                    rows={2}
                    value={settingsForm.bioSummary}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, bioSummary: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-[#F8F6F1] border border-neutral-200 space-y-3">
                  <label className="text-xs font-semibold text-[#0A0B0E] block">
                    Imagem Principal / Capa do Hero (URL direta HTTPS)
                  </label>
                  <div className="grid sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-4 aspect-video rounded-xl overflow-hidden border border-neutral-300 bg-neutral-200">
                      <img
                        src={
                          settingsForm.heroImageUrl ||
                          '/src/assets/images/hero_architecture_itupeva_1796333766704.jpg'
                        }
                        alt="Capa do Hero"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-8 space-y-2.5">
                      <VercelBlobDropzone
                        token={token}
                        category="institucional/hero"
                        multiple={false}
                        compact
                        registerInGallery={false}
                        blobConfigured={data.diagnostics.vercelBlobConfigured}
                        buttonLabel="Enviar imagem do Hero"
                        helperText="Envie direto do dispositivo via Vercel Blob ou cole a URL abaixo."
                        onUploaded={(results) => {
                          if (results[0]?.url) {
                            setSettingsForm({ ...settingsForm, heroImageUrl: results[0].url });
                            setBanner({
                              type: 'success',
                              text: 'Imagem enviada ao Vercel Blob! Clique em "Salvar configurações" para publicar.',
                            });
                          }
                        }}
                      />
                      <input
                        type="url"
                        value={settingsForm.heroImageUrl}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, heroImageUrl: e.target.value })
                        }
                        placeholder="https://..."
                        className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl bg-white"
                      />
                      <p className="text-[11px] text-neutral-500">
                        Clique em &ldquo;Salvar configurações&rdquo; para publicar a capa atualizada no site.
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-60"
                >
                  {savingSettings ? 'Salvando...' : 'Salvar configurações'}
                </button>
              </form>

              {/* Services manager */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-5">
                <h3 className="text-base font-semibold text-[#0A0B0E]">Serviços Oferecidos</h3>
                <form onSubmit={handleCreateService} className="grid sm:grid-cols-3 gap-3">
                  <input
                    required
                    value={srvTitle}
                    onChange={(e) => setSrvTitle(e.target.value)}
                    placeholder="Nome do serviço"
                    className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                  <input
                    required
                    value={srvSummary}
                    onChange={(e) => setSrvSummary(e.target.value)}
                    placeholder="Descrição objetiva"
                    className="sm:col-span-2 px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-3 justify-self-start px-5 py-2 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold"
                  >
                    Adicionar serviço
                  </button>
                </form>

                <div className="divide-y divide-neutral-200">
                  {data.services.map((srv) => (
                    <div key={srv.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#0A0B0E]">{srv.title}</p>
                        <p className="text-xs text-neutral-600">{srv.summary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteService(srv.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: LEADS & REAL-TIME CAPTURE */}
          {tab === 'leads' && (
            <div className="space-y-6">
              {/* Top Domain Activation & 15s Capture Readiness Header */}
              <div className="bg-[#0A0B0E] text-white rounded-2xl p-6 border border-neutral-800 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-[#DFB960] text-[11px] font-semibold">
                      <Radio className="w-3.5 h-3.5 animate-pulse" />
                      Aguardando ativação do domínio principal · SLA 15 segundos
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                      Central de Leads & Captação Automática em Tempo Real
                    </h2>
                    <p className="text-xs sm:text-sm text-neutral-300 max-w-3xl leading-relaxed">
                      Motor de recebimento, qualificação e distribuição configurado para capturar leads qualificados via{' '}
                      <strong className="text-white">Google, Meta Ads e Google Ads</strong> em até{' '}
                      <strong className="text-[#DFB960]">15 segundos</strong> após o apontamento e ativação do domínio principal.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowManualLeadForm((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#C8A24B] text-[#0A0B0E] text-xs font-bold hover:bg-[#DFB960] transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      {showManualLeadForm ? 'Fechar cadastro' : 'Registrar contato manual'}
                    </button>
                  </div>
                </div>

                {/* 4 Channel Readiness Matrix */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                        <Globe className="w-3.5 h-3.5 text-[#DFB960]" />
                        Domínio Principal
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[#DFB960] text-[10px] font-semibold">
                        Aguardando subida
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Aguardando ativação DNS/SSL para liberar recebimento contínuo e atribuição automática de origem.
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                        <Search className="w-3.5 h-3.5 text-emerald-400" />
                        Google & Perfil Empresa
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                        Receptor pronto
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Auto-captação de pesquisas orgânicas em Itupeva e região vinculada às fichas dos imóveis.
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                        <Megaphone className="w-3.5 h-3.5 text-emerald-400" />
                        Meta Ads (IG & FB)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                        Lead Ads armado
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Sincronização direta com formulários instantâneos do Instagram, Facebook e cliques no WhatsApp.
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                        <Zap className="w-3.5 h-3.5 text-[#DFB960]" />
                        Google Ads · SLA 15s
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[#DFB960] text-[10px] font-semibold">
                        Tempo real · 15s
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Qualificação automática por imóvel, faixa de valor e entrega imediata em até 15 segundos.
                    </p>
                  </div>
                </div>
              </div>

              {/* Manual Lead Form */}
              {showManualLeadForm && (
                <form
                  onSubmit={handleCreateManualLead}
                  className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-[#0A0B0E]">
                      Registrar Novo Lead / Atendimento Direto
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowManualLeadForm(false)}
                      className="text-xs text-neutral-500 hover:text-[#0A0B0E]"
                    >
                      Cancelar
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      required
                      value={newLeadName}
                      onChange={(e) => setNewLeadName(e.target.value)}
                      placeholder="Nome completo *"
                      className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                    <input
                      required
                      value={newLeadPhone}
                      onChange={(e) => setNewLeadPhone(e.target.value)}
                      placeholder="WhatsApp / Telefone *"
                      className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                    <input
                      type="email"
                      value={newLeadEmail}
                      onChange={(e) => setNewLeadEmail(e.target.value)}
                      placeholder="E-mail (opcional)"
                      className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                    <input
                      required
                      value={newLeadInterest}
                      onChange={(e) => setNewLeadInterest(e.target.value)}
                      placeholder="Interesse / Código do imóvel *"
                      className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newLeadMessage}
                    onChange={(e) => setNewLeadMessage(e.target.value)}
                    placeholder="Detalhes do atendimento, região desejada ou observações..."
                    className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs text-neutral-700">
                      <input
                        type="checkbox"
                        checked={newLeadLgpd}
                        onChange={(e) => setNewLeadLgpd(e.target.checked)}
                      />
                      Contato autorizado para atendimento comercial (LGPD).
                    </label>
                    <button
                      type="submit"
                      disabled={savingNewLead}
                      className="px-5 py-2.5 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-60"
                    >
                      {savingNewLead ? 'Registrando...' : 'Salvar na fila de atendimento'}
                    </button>
                  </div>
                </form>
              )}

              {/* Lead Pipeline KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                  <p className="text-xs text-neutral-500">Total na Fila</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0A0B0E]">
                    {data.leads.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">Contatos consolidados</p>
                </div>
                <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                  <p className="text-xs text-neutral-500">Novos (Aguardando)</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700">
                    {data.leads.filter((l) => l.status === 'new').length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">Prioridade de retorno 15s</p>
                </div>
                <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                  <p className="text-xs text-neutral-500">Em Atendimento</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-sky-700">
                    {data.leads.filter((l) => l.status === 'contacted').length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">Conversas iniciadas</p>
                </div>
                <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                  <p className="text-xs text-neutral-500">Qualificados</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                    {data.leads.filter((l) => l.status === 'qualified').length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">Prontos para visita / proposta</p>
                </div>
              </div>

              {/* Filter Toolbar & Lead Queue */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#0A0B0E] tabular-nums">
                      Fila de Contatos & Oportunidades ({filteredLeads.length} de {data.leads.length})
                    </h3>
                    <p className="text-xs text-neutral-500">
                      Leads do formulário do site, cliques no WhatsApp e futuras captações automáticas pós-domínio.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={leadSearch}
                        onChange={(e) => setLeadSearch(e.target.value)}
                        placeholder="Buscar nome, telefone ou imóvel..."
                        className="pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-full w-60"
                      />
                    </div>
                    <select
                      value={leadOriginFilter}
                      onChange={(e) =>
                        setLeadOriginFilter(e.target.value as 'all' | LeadSubmission['origin'])
                      }
                      className="px-3 py-1.5 text-xs border border-neutral-300 rounded-full bg-white"
                    >
                      <option value="all">Todas as origens</option>
                      <option value="public_form">Formulário / Captação Web</option>
                      <option value="whatsapp_intent">Intenção WhatsApp</option>
                    </select>
                  </div>
                </div>

                {/* Status Filter Pills */}
                <div className="flex flex-wrap gap-1.5 border-b border-neutral-100 pb-4">
                  {(
                    [
                      { id: 'all', label: 'Todos' },
                      { id: 'new', label: 'Novos' },
                      { id: 'contacted', label: 'Contatados' },
                      { id: 'qualified', label: 'Qualificados' },
                      { id: 'archived', label: 'Arquivados' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setLeadStatusFilter(st.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        leadStatusFilter === st.id
                          ? 'bg-[#0A0B0E] text-white'
                          : 'bg-[#F8F6F1] text-neutral-600 hover:text-[#0A0B0E]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {filteredLeads.length === 0 ? (
                  <div className="rounded-2xl bg-[#F8F6F1] border border-neutral-200 p-8 text-center space-y-2.5">
                    <div className="w-11 h-11 rounded-full bg-[#0A0B0E] text-[#DFB960] flex items-center justify-center mx-auto">
                      <Clock className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-semibold text-[#0A0B0E]">
                      {data.leads.length === 0
                        ? 'Receptor ativo — aguardando ativação do domínio principal'
                        : 'Nenhum contato encontrado com os filtros aplicados'}
                    </p>
                    <p className="text-xs text-neutral-600 max-w-xl mx-auto leading-relaxed">
                      {data.leads.length === 0
                        ? 'Assim que o domínio principal entrar no ar e as campanhas de Google, Meta Ads e Google Ads forem vinculadas, os leads qualificados serão entregues aqui automaticamente em até 15 segundos.'
                        : 'Limpe a busca ou altere o filtro de status para visualizar todos os contatos.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredLeads.map((lead) => {
                      const statusMeta: Record<
                        LeadSubmission['status'],
                        { label: string; cls: string }
                      > = {
                        new: {
                          label: 'Novo',
                          cls: 'bg-amber-50 text-amber-800 border-amber-200',
                        },
                        contacted: {
                          label: 'Em atendimento',
                          cls: 'bg-sky-50 text-sky-800 border-sky-200',
                        },
                        qualified: {
                          label: 'Qualificado',
                          cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                        },
                        archived: {
                          label: 'Arquivado',
                          cls: 'bg-neutral-100 text-neutral-600 border-neutral-200',
                        },
                      };
                      const badge = statusMeta[lead.status];

                      return (
                        <div
                          key={lead.id}
                          className="p-4 sm:p-5 rounded-2xl border border-neutral-200 hover:border-neutral-300 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-2 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-[#0A0B0E]">{lead.name}</p>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-[#F8F6F1] text-neutral-700 border border-neutral-200">
                                {lead.origin === 'whatsapp_intent' ? 'WhatsApp Direto' : 'Formulário Web'}
                              </span>
                              {lead.lgpdConsent && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  LGPD OK
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-700">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A0B0E] tabular-nums">
                                <Phone className="w-3.5 h-3.5 text-[#9A7422]" />
                                {lead.phone}
                              </span>
                              {lead.email && <span className="text-neutral-600">{lead.email}</span>}
                              <span className="text-neutral-600">
                                Interesse: <strong className="text-[#0A0B0E]">{lead.interest}</strong>
                              </span>
                            </div>

                            {lead.message && (
                              <p className="text-xs text-neutral-600 bg-[#F8F6F1] rounded-xl px-3 py-2">
                                {lead.message}
                              </p>
                            )}

                            <p className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400 tabular-nums">
                              <Clock className="w-3 h-3" />
                              Recebido em {new Date(lead.createdAt).toLocaleString('pt-BR')}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              href={buildLeadWhatsappUrl(lead)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => void handleCopyLeadPhone(lead.id, lead.phone)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-neutral-300 text-xs text-neutral-700 hover:border-[#0A0B0E]"
                            >
                              {copiedLeadId === lead.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  Copiado
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copiar
                                </>
                              )}
                            </button>
                            <select
                              value={lead.status}
                              onChange={(e) =>
                                void handleLeadStatus(
                                  lead.id,
                                  e.target.value as LeadSubmission['status']
                                )
                              }
                              className="px-3 py-1.5 text-xs border border-neutral-300 rounded-full bg-white font-medium"
                            >
                              <option value="new">Novo</option>
                              <option value="contacted">Contatado</option>
                              <option value="qualified">Qualificado</option>
                              <option value="archived">Arquivado</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleDeleteLead(lead.id)}
                              aria-label="Excluir lead"
                              className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: TESTIMONIALS */}
          {tab === 'testimonials' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddTestimonial}
                className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4"
              >
                <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                  Depoimentos Autorizados
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <input
                    required
                    value={testAuthor}
                    onChange={(e) => setTestAuthor(e.target.value)}
                    placeholder="Nome do cliente *"
                    className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                  <input
                    value={testContext}
                    onChange={(e) => setTestContext(e.target.value)}
                    placeholder="Bairro / Negociação (opcional)"
                    className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  value={testQuote}
                  onChange={(e) => setTestQuote(e.target.value)}
                  placeholder="Depoimento real do cliente *"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                />
                <label className="flex items-center gap-2 text-xs text-neutral-700">
                  <input
                    type="checkbox"
                    checked={testAuthorized}
                    onChange={(e) => setTestAuthorized(e.target.checked)}
                  />
                  Confirmo que este depoimento possui autorização explícita do cliente para divulgação pública.
                </label>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold"
                >
                  Publicar depoimento
                </button>
              </form>

              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-3">
                {data.testimonials.length === 0 ? (
                  <p className="text-xs text-neutral-500">Nenhum depoimento cadastrado.</p>
                ) : (
                  data.testimonials.map((t) => (
                    <div key={t.id} className="py-3 border-b border-neutral-100 flex justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold">{t.authorName}</p>
                        <p className="text-xs text-neutral-600 mt-1">“{t.quote}”</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTestimonial(t.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-full self-start"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB: AI EDITORIAL ASSISTANT */}
          {tab === 'ai' && (
            <div className="space-y-6">
              <form
                onSubmit={handleGenerateAiDraft}
                className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4"
              >
                <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                  Assistente Editorial IA (Gemini)
                </h2>
                <p className="text-xs text-neutral-600">
                  Gera rascunhos de textos institucionais, SEO e campanhas estritamente com base nos dados
                  confirmados da marca. Todo rascunho exige aprovação administrativa e nunca substitui publicações reais do Instagram.
                </p>
                <div className="grid sm:grid-cols-3 gap-4">
                  <select
                    value={aiTargetType}
                    onChange={(e) => setAiTargetType(e.target.value as AiDraftItem['targetType'])}
                    className="px-3.5 py-2 text-sm border border-neutral-300 rounded-xl bg-white"
                  >
                    <option value="institutional_text">Texto Institucional</option>
                    <option value="seo_meta">Título & Descrição SEO</option>
                    <option value="service_description">Descrição de Serviço</option>
                    <option value="campaign_draft">Rascunho de Campanha</option>
                  </select>
                  <input
                    required
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ex: Texto de apresentação para compradores de casas em condomínio em Itupeva"
                    className="sm:col-span-2 px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={generatingAi}
                  className="px-5 py-2.5 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {generatingAi ? 'Gerando rascunho...' : 'Gerar rascunho para aprovação'}
                </button>
              </form>

              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-[#0A0B0E]">Rascunhos Gerados</h3>
                {data.aiDrafts.length === 0 ? (
                  <p className="text-xs text-neutral-500">Nenhum rascunho gerado ainda.</p>
                ) : (
                  <div className="space-y-4">
                    {data.aiDrafts.map((d) => (
                      <div key={d.id} className="p-4 border border-neutral-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between text-xs text-neutral-500">
                          <span className="font-semibold text-[#0A0B0E]">{d.title}</span>
                          <span className="font-mono">{d.status}</span>
                        </div>
                        <p className="text-xs text-neutral-700 whitespace-pre-line">{d.content}</p>
                        {d.status === 'pending_approval' && (
                          <div className="flex gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => void handleReviewAiDraft(d.id, 'approved')}
                              className="px-3.5 py-1.5 rounded-full bg-emerald-700 text-white text-xs font-semibold"
                            >
                              Aprovar rascunho
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReviewAiDraft(d.id, 'rejected')}
                              className="px-3.5 py-1.5 rounded-full border border-neutral-300 text-xs"
                            >
                              Descartar
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: SEO, LOGS & VERCEL DIAGNOSTICS */}
          {tab === 'diagnostics' && settingsForm && (
            <div className="space-y-6">
              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                  Diagnóstico de Integrações & Deploy na Vercel
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 rounded-xl border border-neutral-200">
                    <p className="text-neutral-500">Firebase & Firestore</p>
                    <p className="mt-1 font-semibold flex items-center gap-1.5 text-emerald-800">
                      <CheckCircle2 className="w-4 h-4" />
                      Provisionado ({data.diagnostics.firebaseProjectId})
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-neutral-200">
                    <p className="text-neutral-500">Login Admin (E-mail/Senha)</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E]">
                      {data.diagnostics.adminEnvConfigured
                        ? 'Ativo via Variáveis de Ambiente'
                        : data.diagnostics.adminClaimed
                          ? 'Ativo via Ativação Inicial'
                          : 'Aguardando configuração'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-neutral-200">
                    <p className="text-neutral-500">Meta / Instagram OAuth</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E]">
                      {data.diagnostics.metaOAuthConfigured
                        ? `Credenciais prontas (${CONNECTION_LABELS[data.diagnostics.metaConnectionState]})`
                        : 'Aguardando META_APP_ID e META_APP_SECRET'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-neutral-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-neutral-500">Vercel Blob Storage</p>
                      <button
                        type="button"
                        onClick={() => void handleCheckBlobStatus()}
                        disabled={checkingBlob}
                        className="text-[11px] font-semibold text-[#9A7422] hover:underline disabled:opacity-50"
                      >
                        {checkingBlob ? 'Testando...' : 'Testar conexão'}
                      </button>
                    </div>
                    <p
                      className={`font-semibold flex items-center gap-1.5 ${
                        data.diagnostics.vercelBlobConfigured
                          ? 'text-emerald-800'
                          : 'text-[#0A0B0E]'
                      }`}
                    >
                      {data.diagnostics.vercelBlobConfigured ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            Auto-configurado
                            {data.diagnostics.blobStoreId
                              ? ` (${data.diagnostics.blobStoreId})`
                              : ''}
                          </span>
                        </>
                      ) : (
                        'Aguardando Storage conectado na Vercel'
                      )}
                    </p>
                    {(blobStatusNote || data.diagnostics.blobSourceEnv) && (
                      <p className="text-[11px] text-neutral-500">
                        {blobStatusNote ||
                          `Variável detectada: ${data.diagnostics.blobSourceEnv}`}
                      </p>
                    )}
                  </div>
                  <div className="p-4 rounded-xl border border-neutral-200">
                    <p className="text-neutral-500">Domínio & Captação 15s</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E]">
                      Aguardando ativação do domínio · /api/leads pronto
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-neutral-200">
                    <p className="text-neutral-500">Gemini API (Servidor)</p>
                    <p className="mt-1 font-semibold text-[#0A0B0E]">
                      {data.diagnostics.geminiConfigured ? 'Configurada' : 'Aguardando GEMINI_API_KEY'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-neutral-200">
                    <p className="text-neutral-500">SEO Dinâmico</p>
                    <div className="mt-1 flex gap-3 font-semibold text-[#0A0B0E]">
                      <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="underline">
                        sitemap.xml
                      </a>
                      <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="underline">
                        robots.txt
                      </a>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F8F6F1] border border-neutral-200 text-xs space-y-2">
                  <p className="font-semibold text-[#0A0B0E]">
                    Variáveis na Vercel (BLOB_READ_WRITE_TOKEN é injetado automaticamente ao conectar o Storage ao projeto):
                  </p>
                  <p className="font-mono text-neutral-700 leading-relaxed">
                    ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_SESSION_SECRET, BLOB_READ_WRITE_TOKEN,
                    META_APP_ID, META_APP_SECRET, META_REDIRECT_URI, CRON_SECRET, GEMINI_API_KEY
                  </p>
                </div>
              </div>

              {/* SEO Settings */}
              <form
                onSubmit={handleSaveSettings}
                className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#9A7422]" />
                  <h3 className="text-base font-semibold text-[#0A0B0E]">SEO & Metadados</h3>
                </div>
                <input
                  value={settingsForm.seoTitle}
                  onChange={(e) => setSettingsForm({ ...settingsForm, seoTitle: e.target.value })}
                  placeholder="Título SEO"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                />
                <textarea
                  rows={2}
                  value={settingsForm.seoDescription}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, seoDescription: e.target.value })
                  }
                  placeholder="Descrição SEO"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-xl"
                />
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold"
                >
                  Atualizar SEO
                </button>
              </form>

              {/* Audit logs */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-3">
                <h3 className="text-base font-semibold text-[#0A0B0E]">Logs Administrativos</h3>
                {data.auditLogs.length === 0 ? (
                  <p className="text-xs text-neutral-500">Nenhuma ação registrada ainda.</p>
                ) : (
                  <div className="divide-y divide-neutral-100 text-xs">
                    {data.auditLogs.map((log) => (
                      <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-semibold text-[#0A0B0E]">{log.action}</span>{' '}
                          <span className="text-neutral-600">— {log.details}</span>
                        </div>
                        <span className="text-neutral-400 tabular-nums shrink-0">
                          {log.actorEmail} · {new Date(log.createdAt).toLocaleString('pt-BR')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
