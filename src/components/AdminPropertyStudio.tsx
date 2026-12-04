import {
  Check,
  ChevronLeft,
  ChevronRight,
  Images,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  VALIDATION_LIMITS,
  type GalleryAsset,
  type PropertyListing,
} from '../types/domain';
import { PropertyImage } from './PropertyImage';
import { VercelBlobDropzone } from './VercelBlobDropzone';

const QUICK_CITIES = [
  'Itupeva - SP',
  'Jundiaí - SP',
  'Cabreúva - SP',
  'Indaiatuba - SP',
  'Louveira - SP',
  'Campinas - SP',
];

const QUICK_HIGHLIGHTS = [
  'Aceita financiamento',
  'Estuda permuta',
  'Aceita FGTS',
  'Condomínio fechado',
  'Piscina',
  'Área gourmet',
  'Documentação em ordem',
  'Transferência de dívida',
];

interface AdminPropertyStudioProps {
  token: string;
  editingProperty: PropertyListing | null;
  galleries: GalleryAsset[];
  blobConfigured: boolean;
  onCancelEdit: () => void;
  onSaved: (message: string, savedProperty: PropertyListing) => Promise<void>;
  onError: (message: string) => void;
}

export function AdminPropertyStudio({
  token,
  editingProperty,
  galleries,
  blobConfigured,
  onCancelEdit,
  onSaved,
  onError,
}: AdminPropertyStudioProps) {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('Itupeva - SP');
  const [propertyType, setPropertyType] =
    useState<PropertyListing['propertyType']>('casa_condominio');
  const [priceLabel, setPriceLabel] = useState('');
  const [areaLabel, setAreaLabel] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [parking, setParking] = useState('');
  const [description, setDescription] = useState('');
  const [highlights, setHighlights] = useState<string[]>([]);
  const [customHighlight, setCustomHighlight] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [published, setPublished] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [manualUrlInput, setManualUrlInput] = useState('');
  const [saving, setSaving] = useState(false);

  // Picker modal for selecting existing Vercel Blob media
  const [libraryPickerTarget, setLibraryPickerTarget] = useState<
    null | 'cover' | 'album' | 'video'
  >(null);

  useEffect(() => {
    if (editingProperty) {
      setCode(editingProperty.code || '');
      setTitle(editingProperty.title || '');
      setNeighborhood(editingProperty.neighborhood || '');
      setCity(editingProperty.city || 'Itupeva - SP');
      setPropertyType(editingProperty.propertyType || 'casa_condominio');
      setPriceLabel(editingProperty.priceLabel || '');
      setAreaLabel(editingProperty.areaLabel || '');
      setBedrooms(editingProperty.bedrooms || '');
      setBathrooms(editingProperty.bathrooms || '');
      setParking(editingProperty.parking || '');
      setDescription(editingProperty.description || '');
      setHighlights(Array.isArray(editingProperty.highlights) ? editingProperty.highlights : []);
      setImageUrl(editingProperty.imageUrl || '');
      setGalleryUrls(
        Array.isArray(editingProperty.galleryUrls) && editingProperty.galleryUrls.length > 0
          ? editingProperty.galleryUrls
          : editingProperty.imageUrl
            ? [editingProperty.imageUrl]
            : []
      );
      setVideoUrl(editingProperty.videoUrl || '');
      setPublished(editingProperty.published !== false);
      setFeatured(editingProperty.featured === true);
    } else {
      resetForm();
    }
  }, [editingProperty]);

  function resetForm() {
    setCode('');
    setTitle('');
    setNeighborhood('');
    setCity('Itupeva - SP');
    setPropertyType('casa_condominio');
    setPriceLabel('');
    setAreaLabel('');
    setBedrooms('');
    setBathrooms('');
    setParking('');
    setDescription('');
    setHighlights([]);
    setCustomHighlight('');
    setImageUrl('');
    setGalleryUrls([]);
    setVideoUrl('');
    setPublished(true);
    setFeatured(false);
    setManualUrlInput('');
  }

  const toggleHighlight = (tag: string) => {
    setHighlights((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag].slice(0, 12)
    );
  };

  const addCustomHighlight = () => {
    const clean = customHighlight.trim();
    if (!clean) return;
    if (!highlights.includes(clean)) {
      setHighlights((prev) => [...prev, clean].slice(0, 12));
    }
    setCustomHighlight('');
  };

  const moveAlbumPhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= galleryUrls.length) return;
    setGalleryUrls((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const removeAlbumPhoto = (urlToRemove: string) => {
    setGalleryUrls((prev) => {
      const next = prev.filter((u) => u !== urlToRemove);
      if (imageUrl === urlToRemove) {
        setImageUrl(next[0] || '');
      }
      return next;
    });
  };

  const appendAlbumUrls = (urls: string[]) => {
    const valid = urls.filter(Boolean);
    if (valid.length === 0) return;
    setGalleryUrls((prev) => Array.from(new Set([...prev, ...valid])).slice(0, 80));
    if (!imageUrl) {
      setImageUrl(valid[0]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      onError('Informe um título com pelo menos 3 caracteres.');
      return;
    }

    setSaving(true);
    const effectiveGallery = Array.from(
      new Set([imageUrl.trim(), ...galleryUrls].filter(Boolean))
    ).slice(0, 80);
    const effectiveCover = imageUrl.trim() || effectiveGallery[0] || '';

    const payload = {
      code: code.trim(),
      title: title.trim(),
      neighborhood: neighborhood.trim(),
      city: city.trim() || 'Itupeva - SP',
      propertyType,
      priceLabel: priceLabel.trim(),
      areaLabel: areaLabel.trim(),
      bedrooms: bedrooms.trim(),
      bathrooms: bathrooms.trim(),
      parking: parking.trim(),
      description: description.trim(),
      highlights,
      imageUrl: effectiveCover,
      miniImageUrl: effectiveGallery[1] || effectiveCover,
      galleryUrls: effectiveGallery,
      videoUrl: videoUrl.trim(),
      origin: editingProperty ? editingProperty.origin : ('manual' as const),
      approved: true,
      published,
      featured,
    };

    try {
      const isEditing = Boolean(editingProperty);
      const res = await fetch(
        isEditing ? `/api/admin/properties/${editingProperty!.id}` : '/api/admin/properties',
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        property?: PropertyListing;
        message?: string;
      };
      if (!res.ok || !json.ok || !json.property) {
        throw new Error(json.message || 'Erro ao salvar dados do imóvel.');
      }

      if (!isEditing) {
        resetForm();
      }
      await onSaved(
        isEditing
          ? `Imóvel "${json.property.title}" atualizado com sucesso.`
          : `Imóvel "${json.property.title}" cadastrado e publicado com sucesso.`,
        json.property
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao salvar imóvel.');
    } finally {
      setSaving(false);
    }
  };

  const previewProp: PropertyListing = {
    id: editingProperty?.id || 'preview',
    code,
    title: title || 'Pré-visualização da capa',
    neighborhood,
    city,
    propertyType,
    priceLabel,
    areaLabel,
    description,
    highlights,
    imageUrl: imageUrl || galleryUrls[0] || '',
    galleryUrls,
    videoUrl,
    permalink: '',
    origin: 'manual',
    approved: true,
    published,
    featured,
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  };

  const filteredLibraryAssets = galleries.filter((g) =>
    libraryPickerTarget === 'video' ? g.mediaType === 'video' : g.mediaType === 'image'
  );

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white rounded-3xl p-6 sm:p-8 space-y-7 border ${
        editingProperty
          ? 'border-[#C8A24B] shadow-[0_24px_60px_-28px_rgba(200,162,75,0.35)]'
          : 'border-neutral-200 shadow-sm'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#9A7422]">
            {editingProperty ? 'Modo de Edição Completa' : 'Novo Cadastro Imobiliário'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0B0E]">
            {editingProperty
              ? `Editando: ${editingProperty.code ? `Cód. ${editingProperty.code} — ` : ''}${editingProperty.title}`
              : 'Cadastrar Imóvel Completo'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {editingProperty && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                onCancelEdit();
              }}
              className="px-4 py-2 rounded-full border border-neutral-300 text-xs font-semibold text-neutral-700 hover:border-[#0A0B0E] hover:text-[#0A0B0E]"
            >
              Cancelar edição
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 transition-colors"
          >
            {saving
              ? 'Salvando...'
              : editingProperty
                ? 'Salvar Alterações Completas'
                : 'Publicar Imóvel Completo'}
          </button>
        </div>
      </div>

      {/* Section 1: Identity & Location */}
      <div className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          1. Identificação & Localização
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-neutral-700">Código</label>
            <input
              maxLength={32}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ex: 2051"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
          <div className="space-y-1 sm:col-span-2 lg:col-span-2">
            <label className="text-xs font-medium text-neutral-700">Título do imóvel *</label>
            <input
              required
              maxLength={VALIDATION_LIMITS.propertyTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Casa Térrea Alto Padrão no Gran Ville São Venâncio"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-neutral-700">Categoria</label>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value as PropertyListing['propertyType'])}
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            >
              <option value="casa_condominio">Casa em Condomínio</option>
              <option value="casa_terrea">Casa Térrea</option>
              <option value="sobrado">Sobrado</option>
              <option value="apartamento">Apartamento</option>
              <option value="terreno">Terreno / Lote</option>
              <option value="chacara">Chácara / Sítio</option>
              <option value="comercial">Comercial / Galpão</option>
              <option value="outro">Outro</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-neutral-700">Condomínio ou Bairro</label>
            <input
              maxLength={120}
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              placeholder="Ex: Gran Ville São Venâncio / Jardim Brasil"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-700">Cidade</label>
            <input
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ex: Itupeva - SP"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CITIES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCity(preset)}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] border transition-colors ${
                    city === preset
                      ? 'bg-[#0A0B0E] text-white border-[#0A0B0E]'
                      : 'bg-[#F8F6F1] text-neutral-600 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Pricing & Technical Specs */}
      <div className="space-y-4 pt-2 border-t border-neutral-100">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          2. Valor & Ficha Técnica
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="space-y-1 col-span-2 sm:col-span-1">
            <label className="text-xs font-medium text-neutral-700">Valor</label>
            <input
              maxLength={80}
              value={priceLabel}
              onChange={(e) => setPriceLabel(e.target.value)}
              placeholder="R$ 1.250.000"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-neutral-700">Área (m²)</label>
            <input
              maxLength={60}
              value={areaLabel}
              onChange={(e) => setAreaLabel(e.target.value)}
              placeholder="300 m²"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-neutral-700">Dormitórios</label>
            <input
              maxLength={16}
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
              placeholder="3 (1 suíte)"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-neutral-700">Banheiros</label>
            <input
              maxLength={16}
              value={bathrooms}
              onChange={(e) => setBathrooms(e.target.value)}
              placeholder="3"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-neutral-700">Vagas</label>
            <input
              maxLength={16}
              value={parking}
              onChange={(e) => setParking(e.target.value)}
              placeholder="4"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>
        </div>

        {/* Highlights / Tags */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-neutral-700">
            Diferenciais & Condições Comerciais
          </label>
          <div className="flex flex-wrap gap-2">
            {QUICK_HIGHLIGHTS.map((tag) => {
              const active = highlights.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleHighlight(tag)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#0A0B0E] text-[#DFB960] border-[#0A0B0E]'
                      : 'bg-[#F8F6F1] text-neutral-700 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {tag}
                </button>
              );
            })}
            {highlights
              .filter((tag) => !QUICK_HIGHLIGHTS.includes(tag))
              .map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleHighlight(tag)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#0A0B0E] text-[#DFB960] border border-[#0A0B0E]"
                >
                  {tag}
                  <X className="w-3 h-3" />
                </button>
              ))}
          </div>
          <div className="flex gap-2 max-w-md pt-1">
            <input
              value={customHighlight}
              onChange={(e) => setCustomHighlight(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomHighlight();
                }
              }}
              placeholder="Adicionar outro diferencial (ex: Energia solar)..."
              className="flex-1 px-3 py-1.5 text-xs border border-neutral-300 rounded-full focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
            <button
              type="button"
              onClick={addCustomHighlight}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-neutral-300 text-xs font-medium hover:border-[#0A0B0E]"
            >
              <Plus className="w-3.5 h-3.5" />
              Incluir
            </button>
          </div>
        </div>
      </div>

      {/* Section 3: Description */}
      <div className="space-y-2 pt-2 border-t border-neutral-100">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            3. Memorial Descritivo Completo
          </label>
          <button
            type="button"
            onClick={() =>
              setDescription((prev) =>
                prev ? `${prev.trimEnd()}\n- ` : '- '
              )
            }
            className="text-[11px] font-medium text-[#9A7422] hover:underline"
          >
            + Inserir tópico (- )
          </button>
        </div>
        <textarea
          rows={5}
          maxLength={VALIDATION_LIMITS.propertyDescriptionMax}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descreva os ambientes, acabamentos, localização, condições de permuta ou financiamento..."
          className="w-full px-4 py-3 text-sm border border-neutral-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B] leading-relaxed"
        />
      </div>

      {/* Section 4: Vercel Blob Device Uploads (Cover + Full Album + Video) */}
      <div className="space-y-5 pt-2 border-t border-neutral-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            4. Fotos, Álbum Completo & Vídeo — Vercel Blob Storage
          </h3>
          <span className="text-[11px] text-neutral-500">
            Marca d&apos;água oficial Família Brasileiro aplicada automaticamente em todas as fotos
          </span>
        </div>

        {/* 4A. Cover Image */}
        <div className="grid lg:grid-cols-12 gap-5 items-start bg-[#F8F6F1]/60 p-4 sm:p-5 rounded-2xl border border-neutral-200/80">
          <div className="lg:col-span-4 space-y-2">
            <p className="text-xs font-semibold text-[#0A0B0E]">Capa Principal</p>
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-neutral-300 bg-neutral-100">
              <PropertyImage
                prop={previewProp}
                watermarkMode="card"
                className="w-full h-full object-cover"
              />
            </div>
            {imageUrl && (
              <button
                type="button"
                onClick={() => setImageUrl('')}
                className="text-[11px] text-red-700 hover:underline"
              >
                Remover foto de capa
              </button>
            )}
          </div>

          <div className="lg:col-span-8 space-y-3">
            <VercelBlobDropzone
              token={token}
              category={`imoveis/${code || 'capa'}`}
              galleryCategoryLabel="Imóveis"
              titlePrefix={title || (code ? `Cód. ${code}` : 'Capa Imóvel')}
              multiple={false}
              compact
              blobConfigured={blobConfigured}
              buttonLabel="Subir foto de capa"
              helperText="Selecione a foto principal diretamente do seu celular ou computador para o Vercel Blob."
              onUploaded={(results) => {
                const url = results[0]?.url;
                if (url) {
                  setImageUrl(url);
                  appendAlbumUrls([url]);
                }
              }}
              onOpenLibrary={() => setLibraryPickerTarget('cover')}
            />
          </div>
        </div>

        {/* 4B. Multi-photo Album Manager */}
        <div className="space-y-3 bg-[#F8F6F1]/60 p-4 sm:p-5 rounded-2xl border border-neutral-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0A0B0E] inline-flex items-center gap-1.5">
              <Images className="w-4 h-4 text-[#9A7422]" />
              Álbum Completo do Imóvel ({galleryUrls.length}{' '}
              {galleryUrls.length === 1 ? 'foto' : 'fotos'})
            </p>
          </div>

          <VercelBlobDropzone
            token={token}
            category={`imoveis/${code || 'album'}`}
            galleryCategoryLabel="Imóveis"
            titlePrefix={title || (code ? `Cód. ${code}` : 'Álbum Imóvel')}
            multiple={true}
            blobConfigured={blobConfigured}
            buttonLabel="Subir várias fotos"
            helperText="Envie várias fotos de uma só vez do dispositivo direto para o Vercel Blob Storage."
            onUploaded={(results) => {
              appendAlbumUrls(results.map((r) => r.url));
            }}
            onOpenLibrary={() => setLibraryPickerTarget('album')}
          />

          {galleryUrls.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 pt-2">
              {galleryUrls.map((url, idx) => {
                const isCover = url === imageUrl;
                return (
                  <div
                    key={`${url}-${idx}`}
                    className={`rounded-2xl overflow-hidden border bg-white flex flex-col justify-between ${
                      isCover ? 'border-[#C8A24B] ring-2 ring-[#C8A24B]/30' : 'border-neutral-200'
                    }`}
                  >
                    <div className="relative aspect-[4/3] bg-neutral-100">
                      <PropertyImage
                        prop={previewProp}
                        srcOverride={url}
                        watermarkMode="thumb"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-mono tabular-nums">
                        #{idx + 1}
                      </span>
                      {isCover && (
                        <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-[#C8A24B] text-[#0A0B0E] text-[10px] font-bold">
                          Capa
                        </span>
                      )}
                    </div>

                    <div className="p-2 flex items-center justify-between gap-1 text-[11px]">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveAlbumPhoto(idx, -1)}
                          title="Mover para esquerda"
                          className="p-1 rounded-full hover:bg-neutral-100 disabled:opacity-30"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === galleryUrls.length - 1}
                          onClick={() => moveAlbumPhoto(idx, 1)}
                          title="Mover para direita"
                          className="p-1 rounded-full hover:bg-neutral-100 disabled:opacity-30"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {!isCover && (
                          <button
                            type="button"
                            onClick={() => setImageUrl(url)}
                            title="Definir como foto principal"
                            className="px-2 py-0.5 rounded-full border border-neutral-200 hover:border-[#C8A24B] hover:text-[#9A7422] font-medium"
                          >
                            Capa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeAlbumPhoto(url)}
                          title="Remover do álbum"
                          className="p-1 rounded-full text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Optional external URL add for power users */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-neutral-200/70">
            <input
              value={manualUrlInput}
              onChange={(e) => setManualUrlInput(e.target.value)}
              placeholder="Opcional: colar URL HTTPS adicional no álbum..."
              className="flex-1 px-3.5 py-2 text-xs border border-neutral-300 rounded-full bg-white"
            />
            <button
              type="button"
              onClick={() => {
                if (manualUrlInput.trim()) {
                  appendAlbumUrls([manualUrlInput.trim()]);
                  setManualUrlInput('');
                }
              }}
              className="px-4 py-2 rounded-full border border-neutral-300 bg-white text-xs font-medium hover:border-[#0A0B0E]"
            >
              Anexar URL ao álbum
            </button>
          </div>
        </div>

        {/* 4C. Property Video Upload (Vercel Blob) */}
        <div className="space-y-3 bg-[#F8F6F1]/60 p-4 sm:p-5 rounded-2xl border border-neutral-200/80">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0A0B0E] inline-flex items-center gap-1.5">
              <Video className="w-4 h-4 text-[#9A7422]" />
              Vídeo de Apresentação do Imóvel (opcional — até 50 MB)
            </p>
            {videoUrl && (
              <button
                type="button"
                onClick={() => setVideoUrl('')}
                className="text-[11px] text-red-700 hover:underline"
              >
                Remover vídeo
              </button>
            )}
          </div>

          <VercelBlobDropzone
            token={token}
            category={`imoveis/${code || 'videos'}`}
            galleryCategoryLabel="Imóveis"
            titlePrefix={title ? `Vídeo — ${title}` : 'Vídeo Imóvel'}
            accept="video/mp4,video/webm,video/quicktime"
            multiple={false}
            compact
            blobConfigured={blobConfigured}
            buttonLabel="Subir vídeo do dispositivo"
            helperText="Envie um tour em MP4, WEBM ou MOV direto do celular para o Vercel Blob."
            onUploaded={(results) => {
              if (results[0]?.url) setVideoUrl(results[0].url);
            }}
            onOpenLibrary={() => setLibraryPickerTarget('video')}
          />

          {videoUrl && (
            <div className="rounded-2xl overflow-hidden border border-neutral-300 bg-black max-w-md aspect-video">
              <video controls className="w-full h-full object-contain" src={videoUrl} />
            </div>
          )}
        </div>
      </div>

      {/* Section 5: Visibility & Publish */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-neutral-200">
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-[#0A0B0E]">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="w-4 h-4 rounded border-neutral-300 text-[#0A0B0E] focus:ring-[#C8A24B]"
            />
            Publicado no site
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-[#0A0B0E]">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 rounded border-neutral-300 text-[#0A0B0E] focus:ring-[#C8A24B]"
            />
            <Star className="w-3.5 h-3.5 text-[#C8A24B]" />
            Exibir em Destaque (Home / Hero)
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#0A0B0E] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 transition-colors"
        >
          <Sparkles className="w-4 h-4 text-[#DFB960]" />
          {saving
            ? 'Salvando imóvel...'
            : editingProperty
              ? 'Salvar Alterações Completas'
              : 'Publicar Imóvel Completo'}
        </button>
      </div>

      {/* Modal: Select Asset from Acervo Vercel Blob */}
      {libraryPickerTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Selecionar mídia do Acervo Vercel Blob"
        >
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[82vh] flex flex-col overflow-hidden border border-neutral-200 shadow-2xl">
            <div className="p-5 border-b border-neutral-200 flex items-center justify-between gap-4">
              <div>
                <h4 className="font-display text-xl font-bold text-[#0A0B0E]">
                  Acervo Vercel Blob ({filteredLibraryAssets.length})
                </h4>
                <p className="text-xs text-neutral-500">
                  Clique em um arquivo enviado anteriormente para reutilizá-lo neste imóvel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLibraryPickerTarget(null)}
                aria-label="Fechar acervo"
                className="p-2 rounded-full hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-4">
              {filteredLibraryAssets.length === 0 ? (
                <p className="col-span-full text-xs text-neutral-500 py-8 text-center">
                  Nenhum arquivo compatível no acervo ainda. Faça um envio do dispositivo acima.
                </p>
              ) : (
                filteredLibraryAssets.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      if (libraryPickerTarget === 'cover') {
                        setImageUrl(asset.url);
                        appendAlbumUrls([asset.url]);
                      } else if (libraryPickerTarget === 'album') {
                        appendAlbumUrls([asset.url]);
                      } else if (libraryPickerTarget === 'video') {
                        setVideoUrl(asset.url);
                      }
                      setLibraryPickerTarget(null);
                    }}
                    className="group text-left border border-neutral-200 rounded-2xl overflow-hidden hover:border-[#C8A24B] transition-colors"
                  >
                    <div className="aspect-[4/3] bg-neutral-100">
                      {asset.mediaType === 'video' ? (
                        <video className="w-full h-full object-cover" src={asset.url} />
                      ) : (
                        <img
                          src={asset.url}
                          alt={asset.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-semibold text-[#0A0B0E] truncate">{asset.title}</p>
                      <p className="text-[10px] text-neutral-500 truncate">{asset.category}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
