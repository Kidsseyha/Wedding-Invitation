import { useState, useRef, ChangeEvent } from 'react';
import {
  Sparkles,
  Layers,
  ChevronDown,
  Upload,
  RefreshCw,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import { WeddingEvent, TemplateConfig } from '../types';
import { ThemeMode } from './ThemeToggle';
import { getFirstNameInitial, resolveMonogramFontFamily } from '../utils/monogramHelpers';
import { getCategoryCoverImage } from '../data/eventTemplates';

interface CoverInfoEditorProps {
  formData: WeddingEvent;
  onUpdateFormData?: (updates: Partial<WeddingEvent>) => void;
  onUpdateConfig?: <K extends keyof TemplateConfig>(key: K, value: TemplateConfig[K]) => Promise<void> | void;
  onUpdateEventImage?: (url: string) => Promise<void> | void;
  onUpdateCoverBackground?: (url: string) => Promise<void> | void;
  theme?: ThemeMode;
  onSave?: () => void;
}

function compressCoverImage(file: File, maxDimension = 2048, quality = 0.92): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result as string;
      if (file.size <= 650 * 1024 && rawDataUrl) {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else if (height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = file.type === 'image/png' && file.size <= 900 * 1024 ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mimeType, quality));
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

// Preset Colors for Cover Invitation EN Name
export const EN_NAME_COLOR_PRESETS = [
  { nameKh: 'មាសប្រណិត (Royal Gold)', hex: '#f5b80f' },
  { nameKh: 'សបរិសុទ្ធ (Pure White)', hex: '#ffffff' },
  { nameKh: 'មាសខ្ចី (Champagne Gold)', hex: '#fde047' },
  { nameKh: 'ពណ៌កុលាប (Rose Gold)', hex: '#fb7185' },
  { nameKh: 'ត្បូងមរកត (Emerald Jade)', hex: '#34d399' },
  { nameKh: 'ផ្ទៃមេឃ (Diamond Sky)', hex: '#38bdf8' },
  { nameKh: 'ទឹកក្រូចមាស (Sunset Amber)', hex: '#fb923c' },
  { nameKh: 'ប្រាក់រលោង (Silver Pearl)', hex: '#e2e8f0' },
];

export default function CoverInfoEditor({
  formData,
  onUpdateFormData,
  onUpdateConfig,
  onUpdateEventImage,
  onUpdateCoverBackground,
  theme = 'dark',
  onSave,
}: CoverInfoEditorProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const coverBgInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isUploadingCoverBg, setIsUploadingCoverBg] = useState(false);
  const [coverBgSaveState, setCoverBgSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const isAnniversary =
    formData.eventType === 'anniversary' ||
    formData.id?.includes('anniversary') ||
    formData.name?.includes('ខួបអាពាហ៍ពិពាហ៍') ||
    formData.name?.includes('Anniversary');
  const isBirthday =
    !isAnniversary &&
    (formData.eventType === 'birthday' ||
      formData.id?.includes('birthday') ||
      formData.name?.includes('ខួបកំណើត') ||
      formData.name?.includes('Birthday'));
  const isEngagement =
    !isAnniversary &&
    !isBirthday &&
    (formData.eventType === 'engagement' ||
      formData.id?.includes('engagement') ||
      formData.name?.includes('ភ្ជាប់ពាក្យ') ||
      formData.name?.includes('Engagement'));
  const isHousewarming =
    !isAnniversary &&
    !isBirthday &&
    !isEngagement &&
    (formData.eventType === 'housewarming' ||
      formData.id?.includes('housewarming') ||
      formData.name?.includes('ឡើងផ្ទះ') ||
      formData.name?.includes('ឡើងគេហដ្ឋាន') ||
      formData.name?.includes('House'));
  const isWedding = !isAnniversary && !isBirthday && !isEngagement && !isHousewarming;

  const isModernWedding =
    isWedding &&
    (formData.id?.toLowerCase().includes('modern') ||
      formData.templateId?.toLowerCase().includes('modern') ||
      formData.name?.includes('សម័យ') ||
      formData.name?.toLowerCase().includes('modern'));

  const resolvedCategory = isAnniversary
    ? 'anniversary'
    : isBirthday
    ? 'birthday'
    : isEngagement
    ? 'engagement'
    : isHousewarming
    ? 'housewarming'
    : 'wedding';

  const currentInvitationPhoto =
    [formData.image, formData.config?.image, formData.cover_image].find(
      (u) => typeof u === 'string' && !['', 'none', 'null', 'undefined', 'false'].includes(u.trim().toLowerCase())
    ) || getCategoryCoverImage(formData.templateId || resolvedCategory);

  const defaultCoverBgForCategory = isAnniversary
    ? '/assets/images/khmer_anniversary_silk_bg_1794794473298.jpg'
    : isHousewarming
    ? '/assets/images/khmer_nature_housewarming_bg_1794537019312.jpg'
    : isEngagement
    ? '/assets/aistudio/videoframe_449_a8254996.png'
    : isBirthday
    ? 'https://images.unsplash.com/photo-1513151233558-d860c5398176?q=80&w=1200&auto=format&fit=crop'
    : isModernWedding
    ? 'https://focuz-staging-space.sgp1.cdn.digitaloceanspaces.com/plan-essential/template/free/template-1/free-background.jpg'
    : '/assets/template15/opening-background.webp';

  const rawCoverBg = formData.config.cover_background;
  const hasCustomCoverBg =
    Boolean(rawCoverBg) &&
    !['', 'none', 'null', 'undefined', 'false'].includes(String(rawCoverBg).trim().toLowerCase()) &&
    !String(rawCoverBg).includes('free-background') &&
    !String(rawCoverBg).includes('default') &&
    !String(rawCoverBg).includes('white_arch_columns') &&
    !String(rawCoverBg).includes('491657278');

  const currentCoverBg = hasCustomCoverBg
    ? rawCoverBg
    : defaultCoverBgForCategory;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploading(true);
    setSaveState('saving');
    try {
      const dataUrl = await compressCoverImage(file);
      if (onUpdateEventImage) {
        await onUpdateEventImage(dataUrl);
      } else {
        onUpdateFormData?.({ image: dataUrl, cover_image: dataUrl });
        await Promise.resolve(onUpdateConfig?.('image', dataUrl));
      }
      setSaveState('saved');
      setTimeout(() => setSaveState('idle'), 3000);
    } catch (err) {
      console.error('Error uploading invitation picture:', err);
      setSaveState('error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleCoverBgFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploadingCoverBg(true);
    setCoverBgSaveState('saving');
    try {
      const dataUrl = await compressCoverImage(file);
      if (onUpdateCoverBackground) {
        await onUpdateCoverBackground(dataUrl);
      } else {
        if (formData.config.hide_cover_background) {
          await Promise.resolve(onUpdateConfig?.('hide_cover_background', false));
        }
        await Promise.resolve(onUpdateConfig?.('cover_background', dataUrl));
      }
      setCoverBgSaveState('saved');
      setTimeout(() => setCoverBgSaveState('idle'), 3000);
    } catch (err) {
      console.error('Error uploading cover background picture:', err);
      setCoverBgSaveState('error');
    } finally {
      setIsUploadingCoverBg(false);
    }
  };

  const monogramLang = formData.config.cover_monogram_lang || 'kh';
  const isKhmerMonogram = monogramLang === 'kh';
  const groomInit = isKhmerMonogram
    ? getFirstNameInitial(formData.groom, formData.groomEn, 'ម')
    : getFirstNameInitial(formData.groomEn, formData.groom, 'M');
  const brideInit = isKhmerMonogram
    ? getFirstNameInitial(formData.bride, formData.brideEn, 'វ')
    : getFirstNameInitial(formData.brideEn, formData.bride, 'V');
  const isLatinMonogram =
    /^[A-Za-z0-9.\s]+$/.test(groomInit) &&
    (Boolean(formData.singlePerson) || /^[A-Za-z0-9.\s]+$/.test(brideInit));
  const monogramFontFamily = resolveMonogramFontFamily(
    monogramLang,
    formData.config.cover_monogram_font_family,
    formData.config.cover_monogram_font_family_en,
    isLatinMonogram
  );
  const monogramColor = formData.config.cover_monogram_color || '#9c732d';
  const monogramSize = parseInt(formData.config.cover_monogram_font_size || '34', 10) || 34;

  const defaultSubtitleKh = formData.config.invitation_kh?.main_title || (isAnniversary
    ? 'ពិធីខួបអាពាហ៍ពិពាហ៍'
    : isBirthday
    ? 'រីករាយពិធីខួបកំណើត'
    : isEngagement
    ? 'ពិធីភ្ជាប់ពាក្យ'
    : isHousewarming
    ? 'ពិធីឡើងគេហដ្ឋានថ្មី'
    : 'សិរីសួស្តី អាពាហ៍ពិពាហ៍');

  const rawSubtitleKh = formData.config.cover_subtitle_kh || defaultSubtitleKh;
  const currentSubtitleKh = rawSubtitleKh === 'រីករាយថ្ងៃកំណើត' ? 'រីករាយពិធីខួបកំណើត' : rawSubtitleKh;
  const currentEnNameColor = formData.config.cover_en_name_color || '#ffffff';

  return (
    <div
      id="cover-information-editor-card"
      className={`rounded-2xl border transition-all overflow-hidden ${
        theme === 'light'
          ? 'bg-gradient-to-br from-amber-50/90 via-white to-amber-50/40 border-amber-300 shadow-md'
          : theme === 'gray'
          ? 'bg-[#1e222b] border-slate-700 shadow-xl'
          : 'bg-gradient-to-b from-black/90 via-[#181512]/95 to-black/90 border-amber-500/50 shadow-2xl'
      }`}
    >
      {/* Header Banner */}
      <div
        className={`px-4 py-3 border-b flex items-center justify-between cursor-pointer select-none ${
          theme === 'light'
            ? 'bg-amber-100/70 border-amber-200'
            : 'bg-gradient-to-r from-amber-950/50 via-amber-900/30 to-amber-950/50 border-amber-500/30'
        }`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-500 shadow-inner">
            <Layers className="w-4 h-4 text-amber-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4
                className={`text-sm font-bold font-khmer ${
                  theme === 'light' ? 'text-amber-950' : 'text-amber-200'
                }`}
              >
                ទិដ្ឋភាព Cover នៃធៀប (Live Cover Preview)
              </h4>
            </div>
            <p
              className={`text-[11px] font-khmer ${
                theme === 'light' ? 'text-amber-900/80' : 'text-amber-300/70'
              }`}
            >
              ផ្ទាំងបង្ហាញទិដ្ឋភាពក្របធៀបជាក់ស្តែង (Real-time Envelope & Cover Preview)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ChevronDown
            className={`w-4 h-4 text-amber-400 transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Miniature Live Cover Preview Frame */}
          <div
            className={`p-3.5 rounded-2xl border text-center relative overflow-hidden ${
              theme === 'light'
                ? 'bg-amber-50/50 border-amber-200 shadow-inner'
                : 'bg-black/60 border-amber-500/30 shadow-inner'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-khmer font-bold text-amber-500 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>ផ្ទាំងទិដ្ឋភាព Cover ជាក់ស្តែង (Live Cover Preview)</span>
              </span>
              <span className="text-[10px] font-mono opacity-70">Envelope Display</span>
            </div>

            {/* Realistic Mini Envelope Mockup - Full Width */}
            <div
              className="relative w-full min-h-52 sm:min-h-60 rounded-xl overflow-hidden border-2 border-amber-400/60 shadow-lg flex flex-col items-center justify-center p-3 text-center"
              style={{
                backgroundImage: `url(${currentCoverBg})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {/* Overlay tint for text legibility */}
              <div className="absolute inset-0 bg-black/45 backdrop-blur-[0.5px]" />

              {/* Mini Curved Title */}
              <div className="relative z-10 w-full max-w-xs sm:max-w-md h-10 -mb-1">
                <svg viewBox="0 0 400 90" className="w-full h-full overflow-visible">
                  <path
                    id="miniSubtitleCurve"
                    d="M 40 70 Q 200 15 360 70"
                    fill="transparent"
                  />
                  <text
                    className="font-norican font-extrabold"
                    fill="#f5b80f"
                    fontSize="26px"
                    letterSpacing="1.5px"
                    style={{ textShadow: '0 2px 5px rgba(0,0,0,0.8)' }}
                  >
                    <textPath href="#miniSubtitleCurve" startOffset="50%" textAnchor="middle">
                      {currentSubtitleKh}
                    </textPath>
                  </text>
                </svg>
              </div>

              {/* Cover Monogram Wreath Preview for Wedding & Engagement, or Profile Portrait Thumbnail for Birthday/Housewarming/Anniversary */}
              {(isWedding || isEngagement) ? (
                <div className="relative z-10 my-1 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#fcfaf5]/95 border border-amber-300/80 shadow-md flex items-center justify-center p-1">
                  <img
                    src="/assets/template15/monogram-frame.webp"
                    alt="Cover monogram"
                    draggable={false}
                    className="w-full h-full object-contain select-none pointer-events-none"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none px-2">
                    <div className="flex items-baseline justify-center gap-0.5 leading-none max-w-full truncate">
                      <span
                        className="font-bold leading-none"
                        style={{
                          fontFamily: monogramFontFamily,
                          fontSize: `${Math.max(11, Math.round(monogramSize * 0.44))}px`,
                          color: monogramColor,
                        }}
                      >
                        {groomInit}
                      </span>
                      {!formData.singlePerson && (
                        <>
                          <span
                            className="font-semibold leading-none opacity-85"
                            style={{
                              fontFamily: monogramFontFamily,
                              fontSize: `${Math.max(8, Math.round(monogramSize * 0.26))}px`,
                              color: monogramColor,
                            }}
                          >
                            &amp;
                          </span>
                          <span
                            className="font-bold leading-none"
                            style={{
                              fontFamily: monogramFontFamily,
                              fontSize: `${Math.max(11, Math.round(monogramSize * 0.44))}px`,
                              color: monogramColor,
                            }}
                          >
                            {brideInit}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  title="ចុចដើម្បីប្តូររូបភាព / Click to change picture"
                  className="relative z-10 my-1 w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-amber-300 shadow-md cursor-pointer group"
                >
                  <img
                    src={currentInvitationPhoto}
                    alt="Invitation profile"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform"
                  />
                </div>
              )}

              {/* Host / Couple Name on Cover */}
              <div className="relative z-10 space-y-0.5">
                <h5
                  style={
                    isEngagement && formData.config.envelope_theme_color
                      ? { color: formData.config.envelope_theme_color }
                      : undefined
                  }
                  className={`font-moul font-black text-sm sm:text-base drop-shadow-md ${
                    isEngagement && formData.config.envelope_theme_color ? '' : 'text-amber-300'
                  }`}
                >
                  {formData.singlePerson
                    ? formData.groom
                    : `${formData.groom} & ${formData.bride}`}
                </h5>
                <p
                  style={{ color: currentEnNameColor }}
                  className="font-norican font-bold text-sm sm:text-base drop-shadow-sm capitalize transition-colors"
                >
                  {formData.singlePerson
                    ? (formData.groomEn || formData.groom)
                    : `${formData.groomEn || formData.groom} & ${formData.brideEn || formData.bride}`}
                </p>
              </div>

              {/* Mini Invited Badge */}
              <div className="relative z-10 mt-2 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 text-amber-950 font-moul text-[10px] shadow-md border border-amber-200 flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                <span>សូមគោរពអញ្ជើញ ភ្ញៀវកិត្តិយស</span>
                <Sparkles className="w-2.5 h-2.5" />
              </div>

              {/* Mini Date on Cover */}
              <div className="relative z-10 mt-1.5 text-[9px] font-khmer text-amber-200/90 font-medium">
                {formData.config.invitation_kh?.date_time || formData.startTime?.split('T')[0] || ''}
              </div>
            </div>

            {/* 1. Envelope Cover Background Picture Uploader (រូបភាពផ្ទៃខាងក្រោយក្របធៀប) */}
            <div
              className={`mt-3 pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left ${
                theme === 'light' ? 'border-amber-200/80' : 'border-amber-500/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  onClick={() => coverBgInputRef.current?.click()}
                  className="relative w-12 h-14 rounded-xl overflow-hidden border border-amber-400/60 shrink-0 bg-black/40 cursor-pointer group"
                >
                  {currentCoverBg ? (
                    <img
                      src={currentCoverBg}
                      alt="Envelope cover background"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-amber-400/60">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-xs font-bold font-khmer ${
                        theme === 'light' ? 'text-amber-950' : 'text-amber-200'
                      }`}
                    >
                      រូបភាពផ្ទៃខាងក្រោយក្របធៀប / Envelope cover background
                    </span>
                    {coverBgSaveState === 'saving' && (
                      <span className="text-[10px] font-khmer font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/30 inline-flex items-center gap-1">
                        <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                        កំពុងរក្សាទុក...
                      </span>
                    )}
                    {coverBgSaveState === 'saved' && (
                      <span className="text-[10px] font-khmer font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500 border border-emerald-500/35 inline-flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        បានរក្សាទុក
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[10px] font-khmer truncate ${
                      theme === 'light' ? 'text-neutral-600' : 'text-amber-300/70'
                    }`}
                  >
                    ប្តូររូបភាពផ្ទៃខាងក្រោយសម្រាប់ផ្ទាំងក្របសំបុត្របើកដំបូង (Envelope Screen)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <input
                  ref={coverBgInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverBgFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => coverBgInputRef.current?.click()}
                  disabled={isUploadingCoverBg}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-amber-950 font-khmer text-xs font-bold shadow-md flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  {isUploadingCoverBg ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>ប្តូររូបភាពក្រប / Change Cover</span>
                </button>
              </div>
            </div>

            {/* 2. Direct Invitation Profile Picture Uploader inside Cover Preview Section */}
            <div
              className={`mt-2.5 pt-2.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left ${
                theme === 'light' ? 'border-amber-200/80' : 'border-amber-500/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-12 h-14 rounded-xl overflow-hidden border border-amber-400/60 shrink-0 bg-black/40 cursor-pointer group"
                >
                  {currentInvitationPhoto ? (
                    <img
                      src={currentInvitationPhoto}
                      alt="Invitation profile picture"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-amber-400/60">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-xs font-bold font-khmer ${
                        theme === 'light' ? 'text-amber-950' : 'text-amber-200'
                      }`}
                    >
                      រូបភាពកម្រងព័ត៌មានអញ្ជើញ / Invitation profile picture
                    </span>
                    {saveState === 'saving' && (
                      <span className="text-[10px] font-khmer font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/30 inline-flex items-center gap-1">
                        <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                        កំពុងរក្សាទុក...
                      </span>
                    )}
                    {saveState === 'saved' && (
                      <span className="text-[10px] font-khmer font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500 border border-emerald-500/35 inline-flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" />
                        បានរក្សាទុក
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[10px] font-khmer truncate ${
                      theme === 'light' ? 'text-neutral-600' : 'text-amber-300/70'
                    }`}
                  >
                    ប្តូររូបភាពសម្រាប់បង្ហាញនៅផ្នែកខាងលើ និងចំកណ្តាលនៃលិខិតអញ្ជើញ
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-amber-950 font-khmer text-xs font-bold shadow-md flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  {isUploading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>ប្តូររូបភាព / Change Picture</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
