import type {
  InstagramAuditItem,
  InstagramMediaItem,
  ServiceItem,
  SiteSettings,
  SocialAccountStatus,
} from '../types/domain';

const VERIFIED_AUDIT_DATE = '2026-12-03T18:27:00.000Z';

export const OFFICIAL_INSTAGRAM_URL = 'https://www.instagram.com/vemcombrasileiro/';
export const OFFICIAL_WHATSAPP_URL = 'https://wa.me/5511942240946';
export const OFFICIAL_PROFILE_SCREENSHOT = '/assets/aistudio/image_bfe4bb33.png';
export const OFFICIAL_LOGO_URL =
  'https://i.postimg.cc/YCrJyFyn/Emblema-Imobiliario-Familia-Brasileiro.png';

export const DEFAULT_INSTAGRAM_POSTS: InstagramMediaItem[] = [
  {
    id: 'ig_DgdQFwjFl2E',
    igId: 'DgdQFwjFl2E',
    mediaType: 'IMAGE',
    mediaUrl: 'https://i.postimg.cc/wvgFp9PW/post1.jpg',
    thumbnailUrl: 'https://i.postimg.cc/wvgFp9PW/post1.jpg',
    permalink: 'https://www.instagram.com/p/DgdQFwjFl2E/?avpt=amRjcmV2ODJ4dTh0',
    caption:
      'Oportunidade em Itupeva e Região! Casa em condomínio fechado com acabamento impecável, estuda permuta e financiamento bancário. Fale com André Brasileiro: (11) 94224-0946.',
    timestamp: '2026-12-03T12:00:00.000Z',
    username: 'vemcombrasileiro',
    childrenUrls: [],
    featured: true,
    visible: true,
    origin: 'instagram_imported',
    importedAt: '2026-12-03T12:00:00.000Z',
    updatedAt: '2026-12-03T12:00:00.000Z',
  },
  {
    id: 'ig_sec_02',
    igId: 'ig_sec_02',
    mediaType: 'IMAGE',
    mediaUrl: 'https://i.postimg.cc/TwfQ6TSt/post2.jpg',
    thumbnailUrl: 'https://i.postimg.cc/TwfQ6TSt/post2.jpg',
    permalink: 'https://www.instagram.com/vemcombrasileiro/',
    caption:
      'Ambientes amplos, conforto e localização privilegiada em Itupeva e Região. Conte com a Família Brasileiro Imóveis para conquistar seu novo lar.',
    timestamp: '2026-12-02T15:30:00.000Z',
    username: 'vemcombrasileiro',
    childrenUrls: [],
    featured: true,
    visible: true,
    origin: 'instagram_imported',
    importedAt: '2026-12-02T15:30:00.000Z',
    updatedAt: '2026-12-02T15:30:00.000Z',
  },
  {
    id: 'ig_sec_03',
    igId: 'ig_sec_03',
    mediaType: 'IMAGE',
    mediaUrl: 'https://i.postimg.cc/Dzq5HSCp/post3.jpg',
    thumbnailUrl: 'https://i.postimg.cc/Dzq5HSCp/post3.jpg',
    permalink: 'https://www.instagram.com/vemcombrasileiro/',
    caption:
      'Qualidade de vida, segurança e as melhores oportunidades de Itupeva e Região. Quer realizar o sonho da casa própria? Vem com o Brasileiro!',
    timestamp: '2026-12-01T10:00:00.000Z',
    username: 'vemcombrasileiro',
    childrenUrls: [],
    featured: true,
    visible: true,
    origin: 'instagram_imported',
    importedAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
];

export const INSTAGRAM_EMPTY_MESSAGE =
  'Acompanhe nossas novidades, lançamentos e oportunidades diretamente no perfil oficial @vemcombrasileiro.';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'site',
  brandName: 'Família Brasileiro Imóveis',
  instagramHandle: '@vemcombrasileiro',
  tagline: 'Conquiste seu lar com a Família Brasileiro',
  bioSummary:
    'Compre seu lar com o Brasileiro. As melhores oportunidades de Itupeva e Região. Quer realizar o sonho da casa própria? Vem com o Brasileiro!',
  whatsappNumber: '(11) 94224-0946',
  whatsappUrl: OFFICIAL_WHATSAPP_URL,
  contactEmail: 'andrebrasileiro278@gmail.com',
  creci: '',
  region: 'Itupeva e Região · SP',
  heroTitle: 'Conquiste seu lar com a Família Brasileiro',
  heroSubtitle:
    'Atendimento imobiliário em Itupeva e Região com foco em casas em condomínio, residências térreas e terrenos selecionados.',
  heroImageUrl: '/src/assets/images/hero_architecture_itupeva_1796333766704.jpg',
  primaryColor: '#0C0D10',
  accentColor: '#C8A24B',
  seoTitle: 'Vem Com Brasileiro — Família Brasileiro Imóveis | Itupeva e Região',
  seoDescription:
    'Conquiste seu lar com a Família Brasileiro (@vemcombrasileiro). Oportunidades de casas em condomínio, casas térreas e terrenos em Itupeva e Região.',
  lgpdNotice:
    'Ao enviar seus dados, você concorda que a Família Brasileiro Imóveis utilize seu contato exclusivamente para atendimento imobiliário solicitado, conforme a LGPD (Lei nº 13.709/2018).',
  updatedAt: VERIFIED_AUDIT_DATE,
};

export const INITIAL_SOCIAL_ACCOUNT: SocialAccountStatus = {
  id: 'instagram_primary',
  platform: 'instagram',
  username: 'vemcombrasileiro',
  igAccountId: '',
  connectionState: 'disconnected',
  permissions: [],
  tokenExpiresAt: '',
  lastSyncAt: '',
  lastError: '',
  updatedAt: VERIFIED_AUDIT_DATE,
};

/**
 * Auditoria estritamente baseada nas informações visíveis no print oficial
 * do perfil @vemcombrasileiro (/assets/aistudio/image_bfe4bb33.png).
 */
export const INITIAL_AUDIT_ITEMS: InstagramAuditItem[] = [
  {
    id: 'audit_username',
    label: 'Nome de usuário',
    category: 'Identidade',
    status: 'CONFIRMADO',
    value: '@vemcombrasileiro',
    source: 'Captura oficial do perfil Instagram',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_display_name',
    label: 'Nome exibido no perfil',
    category: 'Identidade',
    status: 'CONFIRMADO',
    value: 'Conquiste seu lar com a Família Brasileiro',
    source: 'Cabeçalho oficial do perfil Instagram',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_brand_mark',
    label: 'Logotipo e marca visual',
    category: 'Identidade Visual',
    status: 'CONFIRMADO',
    value: 'Monograma FB em dourado com silhueta de casa sobre fundo preto — Família Brasileiro Imóveis',
    source: 'Foto de perfil oficial',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_bio',
    label: 'Biografia oficial',
    category: 'Identidade',
    status: 'CONFIRMADO',
    value:
      'Compre seu lar com o Brasileiro. As melhores oportunidades de Itupeva e Região. Quer realizar o sonho da casa própria? Vem com o Brasileiro!',
    source: 'Biografia do perfil Instagram',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_activity',
    label: 'Atividade comercial',
    category: 'Segmento',
    status: 'CONFIRMADO',
    value: 'Intermediação imobiliária residencial e terrenos (casas em condomínio, casas térreas e lotes)',
    source: 'Biografia e artes oficiais do feed no print',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_broker_name',
    label: 'Corretor identificado nas artes',
    category: 'Atendimento',
    status: 'CONFIRMADO',
    value: 'André Brasileiro',
    source: 'Selo nas publicações oficiais do perfil',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_whatsapp',
    label: 'WhatsApp comercial',
    category: 'Contato',
    status: 'CONFIRMADO',
    value: 'wa.me/5511942240946 · (11) 94224-0946',
    source: 'Link oficial da biografia e artes',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_region',
    label: 'Região e localidades citadas',
    category: 'Atuação',
    status: 'CONFIRMADO',
    value: 'Itupeva/SP e Região (Condomínio Morro Alto, Gran Ville São Venâncio, Jardim Brasil)',
    source: 'Biografia e títulos das publicações no print',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_modalities',
    label: 'Condições comerciais divulgadas',
    category: 'Serviços',
    status: 'CONFIRMADO',
    value: 'Financiamento bancário, estudo de permuta (carro/lote/apê) e transferência de dívida',
    source: 'Chamadas visíveis nos cards oficiais do print',
    publicVisible: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_email',
    label: 'E-mail comercial público',
    category: 'Contato',
    status: 'NAO_DISPONIVEL',
    value: 'Não divulgado na biografia do perfil',
    source: 'Auditoria do print oficial',
    publicVisible: false,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_creci',
    label: 'Registro CRECI',
    category: 'Institucional',
    status: 'NAO_CONFIRMADO',
    value: 'Aguardando confirmação ou preenchimento administrativo',
    source: 'Não visível na captura inicial',
    publicVisible: false,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'audit_live_api',
    label: 'Feed e Reels ao vivo via Meta Graph API',
    category: 'Integração Técnica',
    status: 'NAO_CONFIRMADO',
    value: 'Aguardando autorização OAuth oficial da conta Meta Business/Creator',
    source: 'Módulo oficial Instagram',
    publicVisible: false,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
];

export const INITIAL_CONFIRMED_SERVICES: ServiceItem[] = [
  {
    id: 'srv_condominios',
    title: 'Casas em Condomínio Fechado',
    summary:
      'Seleção de residências térreas e de alto padrão em condomínios de Itupeva, como Gran Ville São Venâncio e Condomínio Morro Alto.',
    region: 'Itupeva e Região · SP',
    orderIndex: 1,
    origin: 'institutional',
    approved: true,
    published: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'srv_terrenos',
    title: 'Terrenos e Lotes Residenciais',
    summary:
      'Oportunidades de lotes planos e áreas residenciais em bairros consolidados de Itupeva, como o Jardim Brasil, com foco em construção própria ou investimento.',
    region: 'Itupeva e Região · SP',
    orderIndex: 2,
    origin: 'institutional',
    approved: true,
    published: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
  {
    id: 'srv_negociacao',
    title: 'Financiamento, Permuta e Transferência',
    summary:
      'Acompanhamento direto com o corretor André Brasileiro na análise de financiamento bancário, estudo de permuta por veículo ou imóvel e transferência de dívida.',
    region: 'Atendimento via WhatsApp (11) 94224-0946',
    orderIndex: 3,
    origin: 'institutional',
    approved: true,
    published: true,
    updatedAt: VERIFIED_AUDIT_DATE,
  },
];
