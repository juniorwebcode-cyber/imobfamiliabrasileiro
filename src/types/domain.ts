export const VALIDATION_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  brandNameMax: 120,
  handleMax: 64,
  taglineMax: 180,
  bioSummaryMax: 600,
  whatsappNumberMax: 32,
  whatsappUrlMax: 240,
  emailMax: 180,
  creciMax: 48,
  regionMax: 120,
  heroTitleMax: 160,
  heroSubtitleMax: 400,
  urlMax: 1000,
  seoTitleMax: 120,
  seoDescriptionMax: 240,
  lgpdNoticeMax: 600,
  propertyTitleMax: 160,
  propertyDescriptionMax: 3000,
  leadNameMax: 120,
  leadPhoneMax: 32,
  leadInterestMax: 120,
  leadMessageMax: 1200,
  quoteMax: 600,
  aiContentMax: 2500,
} as const;

export type AuditStatus = 'CONFIRMADO' | 'NAO_CONFIRMADO' | 'NAO_DISPONIVEL';
export type ContentOrigin =
  | 'manual'
  | 'instagram_imported'
  | 'institutional'
  | 'team'
  | 'ai_assisted'
  | 'vercel_blob';

export type InstagramConnectionState =
  | 'disconnected'
  | 'connected'
  | 'token_expired'
  | 'permission_error'
  | 'rate_limited'
  | 'auth_error';

export type InstagramMediaType = 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' | 'REEL' | 'UNAVAILABLE';

export interface SiteSettings {
  id: string;
  brandName: string;
  instagramHandle: string;
  tagline: string;
  bioSummary: string;
  whatsappNumber: string;
  whatsappUrl: string;
  contactEmail: string;
  creci: string;
  region: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  primaryColor: string;
  accentColor: string;
  seoTitle: string;
  seoDescription: string;
  lgpdNotice: string;
  updatedAt: string;
}

export interface InstagramAuditItem {
  id: string;
  label: string;
  category: string;
  status: AuditStatus;
  value: string;
  source: string;
  publicVisible: boolean;
  updatedAt: string;
}

export interface InstagramMediaItem {
  id: string;
  igId: string;
  mediaType: InstagramMediaType;
  mediaUrl: string;
  thumbnailUrl: string;
  permalink: string;
  caption: string;
  timestamp: string;
  username: string;
  childrenUrls: string[];
  featured: boolean;
  visible: boolean;
  origin: 'instagram_imported';
  importedAt: string;
  updatedAt: string;
}

export interface InstagramSyncLog {
  id: string;
  status: 'success' | 'partial' | 'error' | 'disconnected';
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  errorMessage: string;
  triggeredBy: string;
  createdAt: string;
}

export interface SocialAccountStatus {
  id: string;
  platform: 'instagram';
  username: string;
  igAccountId: string;
  connectionState: InstagramConnectionState;
  permissions: string[];
  tokenExpiresAt: string;
  lastSyncAt: string;
  lastError: string;
  updatedAt: string;
}

export interface PropertyListing {
  id: string;
  code?: string;
  title: string;
  neighborhood: string;
  city: string;
  propertyType:
    | 'casa_condominio'
    | 'casa_terrea'
    | 'terreno'
    | 'sobrado'
    | 'apartamento'
    | 'chacara'
    | 'comercial'
    | 'outro';
  priceLabel: string;
  areaLabel: string;
  bedrooms?: string;
  bathrooms?: string;
  parking?: string;
  description: string;
  highlights: string[];
  imageUrl: string;
  miniImageUrl?: string;
  galleryUrls?: string[];
  videoUrl: string;
  permalink: string;
  origin: ContentOrigin;
  approved: boolean;
  published: boolean;
  featured: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceItem {
  id: string;
  title: string;
  summary: string;
  region: string;
  orderIndex: number;
  origin: ContentOrigin;
  approved: boolean;
  published: boolean;
  updatedAt: string;
}

export interface GalleryAsset {
  id: string;
  title: string;
  category: string;
  mediaType: 'image' | 'video';
  url: string;
  originalName: string;
  origin: ContentOrigin;
  uploadedBy: string;
  published: boolean;
  createdAt: string;
}

export interface TestimonialItem {
  id: string;
  authorName: string;
  contextLabel: string;
  quote: string;
  authorized: boolean;
  published: boolean;
  origin: 'manual' | 'team';
  createdAt: string;
}

export interface LeadSubmission {
  id: string;
  name: string;
  phone: string;
  email: string;
  interest: string;
  message: string;
  propertyId: string;
  lgpdConsent: boolean;
  status: 'new' | 'contacted' | 'qualified' | 'archived';
  origin: 'public_form' | 'whatsapp_intent';
  createdAt: string;
}

export interface AiDraftItem {
  id: string;
  targetType: 'institutional_text' | 'seo_meta' | 'service_description' | 'campaign_draft';
  title: string;
  content: string;
  origin: 'ai_assisted';
  status: 'pending_approval' | 'approved' | 'rejected';
  createdBy: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  targetCollection: string;
  targetId: string;
  actorEmail: string;
  details: string;
  createdAt: string;
}

export interface IntegrationDiagnostics {
  firebaseConfigured: boolean;
  firebaseProjectId: string;
  adminEnvConfigured: boolean;
  adminClaimed: boolean;
  metaOAuthConfigured: boolean;
  metaRedirectUri: string;
  metaConnectionState: InstagramConnectionState;
  vercelBlobConfigured: boolean;
  blobStoreId?: string;
  blobSourceEnv?: string;
  geminiConfigured: boolean;
  cronConfigured: boolean;
}
