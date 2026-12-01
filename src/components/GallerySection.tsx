import { ThemeMode } from "./ThemeToggle";
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, X, ChevronLeft, ChevronRight, Maximize2, Grid, LayoutGrid, Layers, RefreshCw, BookOpen, Heart, MousePointer2, Film, Sliders, ZoomIn, ZoomOut, Move } from 'lucide-react';
import { Language, GalleryPhotoTransform } from '../types';
import { isVideoMedia } from '../utils/videoCompressor';

function resolvePhotoTransform(
  transforms: GalleryPhotoTransform[] | undefined,
  idx: number,
  photoUrl?: string
): Required<GalleryPhotoTransform> {
  const t = transforms?.[idx];
  const isUploadedDataImg = typeof photoUrl === 'string' && photoUrl.startsWith('data:image/');
  return {
    zoom: typeof t?.zoom === 'number' && !Number.isNaN(t.zoom) ? t.zoom : 1,
    offsetX: typeof t?.offsetX === 'number' && !Number.isNaN(t.offsetX) ? t.offsetX : 0,
    offsetY: typeof t?.offsetY === 'number' && !Number.isNaN(t.offsetY) ? t.offsetY : 0,
    fit: t?.fit === 'cover' ? 'cover' : t?.fit === 'contain' || isUploadedDataImg ? 'contain' : 'cover',
  };
}

function GalleryMedia({
  src,
  alt,
  className,
  transform,
}: {
  src: string;
  alt: string;
  className: string;
  transform?: GalleryPhotoTransform;
}) {
  const zoom = typeof transform?.zoom === 'number' && !Number.isNaN(transform.zoom) ? transform.zoom : 1;
  const offsetX = typeof transform?.offsetX === 'number' && !Number.isNaN(transform.offsetX) ? transform.offsetX : 0;
  const offsetY = typeof transform?.offsetY === 'number' && !Number.isNaN(transform.offsetY) ? transform.offsetY : 0;
  const fit = transform?.fit === 'contain' ? 'contain' : 'cover';
  const hasTransform = zoom !== 1 || offsetX !== 0 || offsetY !== 0;

  const resolvedClassName =
    fit === 'contain'
      ? className.replace(/\bobject-cover\b/g, 'object-contain')
      : className;

  const mediaStyle: React.CSSProperties | undefined = hasTransform
    ? {
        transform: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
        transformOrigin: 'center center',
      }
    : undefined;

  if (isVideoMedia(src)) {
    return (
      <div className="relative w-full h-full bg-neutral-950">
        <video
          src={src}
          autoPlay
          loop
          muted
          playsInline
          style={mediaStyle}
          className={resolvedClassName}
        />
        <div className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-sm border border-amber-400/30 text-[9px] font-sans font-bold text-amber-300 flex items-center gap-0.5 pointer-events-none">
          <Film className="w-2.5 h-2.5 text-amber-400" />
          <span>VIDEO</span>
        </div>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      style={mediaStyle}
      className={resolvedClassName}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}

interface GallerySectionProps {
  photos: string[];
  gallery_photo_captions?: string[];
  gallery_photo_transforms?: GalleryPhotoTransform[];
  onUpdatePhotoTransform?: (index: number, transform: GalleryPhotoTransform) => void;
  language: Language;
  primaryColor?: string;
  textColor?: string;
  theme?: ThemeMode;
  eventType?: string;
  defaultLayoutStyle?: 'bento' | 'grid' | 'alternating' | 'carousel' | 'masonry' | 'polaroid-grid' | 'circular' | 'filmstrip' | 'luxury-gold' | 'magazine-vibe' | 'heart-mosaic' | 'parallax-scroll';
}

export default function GallerySection({
  photos,
  gallery_photo_captions = [],
  gallery_photo_transforms = [],
  onUpdatePhotoTransform,
  language,
  primaryColor = '#f5b80f',
  textColor = '#f5b80f',
  theme = 'dark',
  eventType = 'wedding',
  defaultLayoutStyle = 'bento',
}: GallerySectionProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [fittingIdx, setFittingIdx] = useState<number | null>(null);
  const [layoutStyle, setLayoutStyle] = useState<'bento' | 'grid' | 'alternating' | 'carousel' | 'masonry' | 'polaroid-grid' | 'circular' | 'filmstrip' | 'luxury-gold' | 'magazine-vibe' | 'heart-mosaic' | 'parallax-scroll'>(defaultLayoutStyle);

  useEffect(() => {
    if (defaultLayoutStyle) {
      setLayoutStyle(defaultLayoutStyle);
    }
  }, [defaultLayoutStyle]);

  const getBadgeTitle = () => {
    switch (eventType) {
      case 'birthday':
        return language === 'kh' ? 'កម្រងរូបភាពខួបកំណើត' : 'Birthday Gallery';
      case 'housewarming':
        return language === 'kh' ? 'កម្រងរូបភាពឡើងផ្ទះ' : 'Housewarming Gallery';
      case 'engagement':
        return language === 'kh' ? 'កម្រងរូបភាពភ្ជាប់ពាក្យ' : 'Engagement Gallery';
      case 'anniversary':
        return language === 'kh' ? 'វិចិត្រសាលរឿងរ៉ាវស្នេហា' : 'Anniversary Story Gallery';
      case 'wedding':
      default:
        return language === 'kh' ? 'កម្រងរូបភាពអនុស្សាវរីយ៍' : 'Pre-Wedding Memories';
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedIdx === null) return;
      if (e.key === 'Escape') setSelectedIdx(null);
      if (e.key === 'ArrowRight') {
        setSelectedIdx(prev => (prev !== null ? (prev + 1) % photos.length : 0));
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIdx(prev => (prev !== null ? (prev - 1 + photos.length) % photos.length : 0));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIdx, photos.length]);

  const renderFitFrameButton = (idx: number) => {
    if (!onUpdatePhotoTransform) return null;
    const t = resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx]);
    const isCustomized = t.zoom !== 1 || t.offsetX !== 0 || t.offsetY !== 0 || t.fit === 'contain';
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setFittingIdx(idx);
        }}
        className={`absolute top-2 right-2 z-20 px-2.5 py-1 rounded-lg backdrop-blur-md text-[10px] sm:text-xs font-khmer font-bold shadow-lg flex items-center gap-1 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer border ${
          isCustomized
            ? 'bg-amber-400 text-amber-950 border-amber-200'
            : 'bg-black/75 hover:bg-amber-400 text-amber-300 hover:text-amber-950 border-amber-400/40'
        }`}
        title={language === 'kh' ? 'កែតម្រូវរូបភាពឱ្យសមនឹងស៊ុម' : 'Adjust picture to fit frame'}
      >
        <Sliders className="w-3 h-3 shrink-0" />
        <span>{language === 'kh' ? 'កែស៊ុមរូប' : 'Fit Frame'}</span>
      </button>
    );
  };

  return (
    <section id="gallery-section" className="py-10 px-3 sm:px-6 text-center">
      <motion.div
        initial={{ opacity: 0, y: 25 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-5xl mx-auto px-2"
      >
        <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full ${theme === 'light' ? 'bg-amber-100/70 border-amber-300/60 shadow-sm' : 'bg-amber-950/40 border-amber-500/30'} border text-xs font-khmer mb-2.5`}>
          <Camera className="w-4 h-4" style={{ color: primaryColor }} />
          <span className="font-bold" style={{ color: primaryColor }}>{getBadgeTitle()}</span>
        </div>

        <h2
          style={{ color: primaryColor }}
          className="text-xl sm:text-2xl font-moul mb-6 drop-shadow-sm"
        >
          {language === 'kh' ? 'កម្រងរូបភាព' : 'PHOTO GALLERY'}
        </h2>

        {/* 1. Bento Collage Layout */}
        {layoutStyle === 'bento' && (
          <div className="grid grid-cols-3 gap-3 sm:gap-4 md:gap-5">
            {photos.map((photo, idx) => {
              // Pattern: Row 1 has Big (#1) + Small (#2); Row 2 has Small (#3) + Big (#4)
              const isBig = Math.floor(idx / 2) % 2 === 0 ? (idx % 2 === 0) : (idx % 2 !== 0);
              const colSpanClass = isBig ? 'col-span-2' : 'col-span-1';
              const aspectClass = isBig ? 'aspect-[8/5]' : 'aspect-[4/5]';
              const photoTransform = resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx]);

              return (
                <motion.div
                  key={idx}
                  layoutId={`gallery-photo-bento-${idx}`}
                  whileHover={{ scale: 1.025, y: -3 }}
                  whileTap={{ scale: 0.975 }}
                  onClick={() => setSelectedIdx(idx)}
                  className={`${colSpanClass} ${aspectClass} group relative rounded-2xl overflow-hidden ${
                    theme === 'light'
                      ? 'border-2 border-amber-400/80 bg-neutral-950 shadow-[0_8px_30px_rgba(217,119,6,0.15)] ring-1 ring-amber-300/40'
                      : 'border border-amber-500/30 bg-neutral-950/90 shadow-[0_8px_30px_rgba(0,0,0,0.7)] ring-1 ring-amber-400/10'
                  } cursor-pointer transition-all duration-300`}
                >
                  <GalleryMedia
                    src={photo}
                    alt={eventType === 'housewarming' ? `Housewarming photo ${idx + 1}` : `Pre-wedding photo ${idx + 1}`}
                    transform={photoTransform}
                    className="w-full h-full object-cover transition-transform duration-300 ease-out"
                  />

                  {/* Elegant golden gradient overlay at base */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-70 group-hover:opacity-40 transition-opacity duration-300 pointer-events-none" />

                  {/* Elegant Caption Overlay */}
                  <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-500/20 shadow pointer-events-none">
                    <span className="font-moul text-[9px] sm:text-xs text-amber-300 tracking-wide text-center line-clamp-1">
                      {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                    </span>
                  </div>

                  {/* Photo Index Badge */}
                  <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-md text-amber-300 border border-amber-400/20 text-[10px] sm:text-xs font-mono font-bold shadow pointer-events-none">
                    #{idx + 1}
                  </div>

                  {/* Fit Frame Button for Owner */}
                  {renderFitFrameButton(idx)}

                  {/* Hover Zoom Indicator */}
                  <div className={`absolute inset-0 ${theme === 'light' ? 'bg-amber-950/20' : 'bg-black/35'} opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none`}>
                    <div className="w-10 h-10 rounded-xl bg-amber-400/90 text-amber-950 backdrop-blur-sm flex items-center justify-center shadow-xl transform scale-90 group-hover:scale-100 transition-transform duration-300">
                      <Maximize2 className="w-4 h-4" />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* 2. Elegant Symmetrical Grid */}
        {layoutStyle === 'grid' && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
            {photos.map((photo, idx) => (
              <motion.div
                key={idx}
                layoutId={`gallery-photo-grid-${idx}`}
                whileHover={{ scale: 1.03, y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSelectedIdx(idx)}
                className={`group relative aspect-square rounded-2xl overflow-hidden ${
                  theme === 'light'
                    ? 'border-2 border-amber-400/80 bg-neutral-950 shadow-[0_8px_30px_rgba(217,119,6,0.15)] ring-1 ring-amber-300/40'
                    : 'border border-amber-500/30 bg-neutral-950/90 shadow-[0_8px_30px_rgba(0,0,0,0.7)] ring-1 ring-amber-400/10'
                } cursor-pointer transition-all duration-300`}
              >
                <GalleryMedia
                  src={photo}
                  alt={eventType === 'housewarming' ? `Housewarming photo ${idx + 1}` : `Pre-wedding photo ${idx + 1}`}
                  transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                  className="w-full h-full object-cover transition-transform duration-300 ease-out"
                />

                {/* Elegant golden gradient overlay at base */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-70 group-hover:opacity-40 transition-opacity duration-300 pointer-events-none" />

                {/* Elegant Caption Overlay */}
                <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-500/20 shadow pointer-events-none">
                  <span className="font-moul text-[9px] sm:text-xs text-amber-300 tracking-wide text-center line-clamp-1">
                    {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                  </span>
                </div>

                {/* Photo Index Badge */}
                <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-md text-amber-300 border border-amber-400/20 text-[10px] sm:text-xs font-mono font-bold shadow pointer-events-none">
                  #{idx + 1}
                </div>

                {/* Fit Frame Button for Owner */}
                {renderFitFrameButton(idx)}

                {/* Hover Zoom Indicator */}
                <div className={`absolute inset-0 ${theme === 'light' ? 'bg-amber-950/20' : 'bg-black/35'} opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none`}>
                  <div className="w-10 h-10 rounded-xl bg-amber-400/90 text-amber-950 backdrop-blur-sm flex items-center justify-center shadow-xl transform scale-90 group-hover:scale-100 transition-transform duration-300">
                    <Maximize2 className="w-4 h-4" />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* 3. Alternating Flow Layout */}
        {layoutStyle === 'alternating' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 max-w-4xl mx-auto">
            {photos.map((photo, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <motion.div
                  key={idx}
                  layoutId={`gallery-photo-alt-${idx}`}
                  whileHover={{ scale: 1.02, rotate: isEven ? 1 : -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedIdx(idx)}
                  className={`group cursor-pointer p-4 rounded-3xl transition-all duration-500 ${
                    theme === 'light'
                      ? 'bg-gradient-to-b from-amber-50 to-white border-2 border-amber-200 shadow-xl'
                      : 'bg-gradient-to-b from-neutral-900 to-neutral-950 border border-amber-500/20 shadow-[0_15px_40px_rgba(0,0,0,0.6)]'
                  } ${isEven ? 'md:translate-y-4' : 'md:-translate-y-4'}`}
                >
                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-neutral-950">
                    <GalleryMedia
                      src={photo}
                      alt={eventType === 'housewarming' ? `Housewarming photo ${idx + 1}` : `Pre-wedding photo ${idx + 1}`}
                      transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                      className="w-full h-full object-cover transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 pointer-events-none" />
                    
                    {/* Badge */}
                    <div className="absolute top-3 left-3 z-10 px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-md text-amber-300 border border-amber-400/20 text-[10px] sm:text-xs font-mono font-bold shadow pointer-events-none">
                      #{idx + 1}
                    </div>

                    {renderFitFrameButton(idx)}
                  </div>
                  
                  {/* Styled Footer for Alternative Style */}
                  <div className="mt-3 text-center">
                    <span className="font-moul text-xs sm:text-sm tracking-wide" style={{ color: primaryColor }}>
                      {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* 4. Interactive Slide-Show Carousel */}
        {layoutStyle === 'carousel' && (
          <div className="relative max-w-2xl mx-auto px-4 py-2">
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={() => {
                  const current = selectedIdx !== null ? selectedIdx : 0;
                  setSelectedIdx((current - 1 + photos.length) % photos.length);
                }}
                className={`p-3 rounded-full border shadow-lg transition-all duration-300 ${
                  theme === 'light' 
                    ? 'bg-white hover:bg-amber-100 text-amber-900 border-amber-300' 
                    : 'bg-neutral-900 hover:bg-neutral-800 text-amber-400 border-amber-500/30'
                }`}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              
              <div className="relative w-full max-w-sm aspect-[3/4] overflow-hidden rounded-3xl shadow-2xl border-2 border-amber-500/30 bg-neutral-950">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedIdx ?? 0}
                    initial={{ opacity: 0, x: 50, scale: 0.95 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -50, scale: 0.95 }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-0 cursor-pointer"
                    onClick={() => setSelectedIdx(selectedIdx ?? 0)}
                  >
                    <GalleryMedia
                      src={photos[selectedIdx ?? 0]}
                      alt="Carousel memory"
                      transform={resolvePhotoTransform(gallery_photo_transforms, selectedIdx ?? 0)}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 pointer-events-none" />
                    
                    {/* Indicator Badge */}
                    <div className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full bg-black/70 text-amber-300 font-mono text-xs border border-amber-500/30 pointer-events-none">
                      {language === 'kh' ? 'រូបថតទី ' : 'Photo '} {(selectedIdx ?? 0) + 1} / {photos.length}
                    </div>

                    {renderFitFrameButton(selectedIdx ?? 0)}
                    
                    {/* Elegant Caption Overlay */}
                    <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex items-center justify-center w-5/6 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-500/20 shadow pointer-events-none">
                      <span className="font-moul text-[9px] sm:text-xs text-amber-300 tracking-wide text-center line-clamp-1">
                        {gallery_photo_captions[selectedIdx ?? 0] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${(selectedIdx ?? 0) + 1}` : `Memory Frame #${(selectedIdx ?? 0) + 1}`)}
                      </span>
                    </div>

                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/50 backdrop-blur-sm border border-white/10 pointer-events-none">
                      <Maximize2 className="w-3 text-amber-300 animate-pulse" />
                      <span className="text-[10px] text-white font-khmer">{language === 'kh' ? 'ចុចពង្រីកធំ' : 'Click to Zoom'}</span>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
              
              <button
                onClick={() => {
                  const current = selectedIdx !== null ? selectedIdx : 0;
                  setSelectedIdx((current + 1) % photos.length);
                }}
                className={`p-3 rounded-full border shadow-lg transition-all duration-300 ${
                  theme === 'light' 
                    ? 'bg-white hover:bg-amber-100 text-amber-900 border-amber-300' 
                    : 'bg-neutral-900 hover:bg-neutral-800 text-amber-400 border-amber-500/30'
                }`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            
            {/* Carousel Dot Indicators */}
            <div className="flex justify-center gap-1.5 mt-5">
              {photos.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedIdx(i)}
                  className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                    (selectedIdx ?? 0) === i 
                      ? 'bg-amber-500 w-6' 
                      : theme === 'light' ? 'bg-amber-200' : 'bg-neutral-700'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* 5. Classic Masonry Column Flow */}
        {layoutStyle === 'masonry' && (
          <div className="columns-2 md:columns-3 gap-3 sm:gap-4 md:gap-5 space-y-3 sm:space-y-4 md:space-y-5 max-w-5xl mx-auto">
            {photos.map((photo, idx) => (
              <motion.div
                key={idx}
                whileHover={{ scale: 1.025, y: -2 }}
                whileTap={{ scale: 0.975 }}
                onClick={() => setSelectedIdx(idx)}
                className={`break-inside-avoid relative rounded-2xl overflow-hidden cursor-pointer ${
                  theme === 'light'
                    ? 'border-2 border-amber-400/80 bg-neutral-950 shadow-lg'
                    : 'border border-amber-500/20 bg-neutral-950/90 shadow-2xl'
                }`}
              >
                <GalleryMedia
                  src={photo}
                  alt={`Masonry photo ${idx + 1}`}
                  transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                  className="w-full h-auto object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-65 pointer-events-none" />
                {renderFitFrameButton(idx)}
                <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-amber-500/20 shadow pointer-events-none">
                  <span className="font-moul text-[9px] sm:text-xs text-amber-300 text-center line-clamp-1">
                    {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* 6. Physical Polaroid Grid style */}
        {layoutStyle === 'polaroid-grid' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 max-w-4xl mx-auto">
            {photos.map((photo, idx) => (
              <motion.div
                key={idx}
                whileHover={{ scale: 1.03, rotate: idx % 2 === 0 ? 1 : -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSelectedIdx(idx)}
                className={`p-3 pb-8 rounded-lg shadow-2xl border transition-all duration-300 cursor-pointer text-center ${
                  theme === 'light'
                    ? 'bg-amber-50/40 border-amber-200 shadow-amber-900/10'
                    : 'bg-neutral-900 border-amber-500/20 shadow-black shadow-[0_15px_30px_rgba(0,0,0,0.6)]'
                }`}
              >
                <div className="aspect-square rounded overflow-hidden relative bg-neutral-950">
                  <GalleryMedia
                    src={photo}
                    alt={`Polaroid photo ${idx + 1}`}
                    transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/5 pointer-events-none" />
                  {renderFitFrameButton(idx)}
                </div>
                <div className="mt-4 px-1.5">
                  <p className="font-moul text-xs text-amber-400 font-bold tracking-wide break-words line-clamp-2">
                    {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* 7. Circular / Oval Frame Layout with golden borders */}
        {layoutStyle === 'circular' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-5xl mx-auto">
            {photos.map((photo, idx) => (
              <motion.div
                key={idx}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedIdx(idx)}
                className="flex flex-col items-center cursor-pointer relative"
              >
                <div className={`relative aspect-[3/4] w-full rounded-[100px] overflow-hidden border-4 ${
                  theme === 'light' ? 'border-amber-400 shadow-xl' : 'border-amber-500/40 shadow-2xl'
                } bg-neutral-950`}>
                  <GalleryMedia
                    src={photo}
                    alt={`Circular frame photo ${idx + 1}`}
                    transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-50 pointer-events-none" />
                </div>
                {renderFitFrameButton(idx)}
                <p className="mt-3 font-moul text-xs text-amber-400 text-center px-1 line-clamp-1 max-w-[90%]">
                  {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                </p>
              </motion.div>
            ))}
          </div>
        )}

        {/* 8. Retro Filmstrip Layout */}
        {layoutStyle === 'filmstrip' && (
          <div className="relative w-full overflow-x-auto py-4 scrollbar-thin scrollbar-thumb-amber-500/30 scrollbar-track-transparent">
            <div className="flex gap-4 px-4 min-w-max">
              {photos.map((photo, idx) => (
                <motion.div
                  key={idx}
                  whileHover={{ scale: 1.025, y: -3 }}
                  whileTap={{ scale: 0.975 }}
                  onClick={() => setSelectedIdx(idx)}
                  className="relative w-64 aspect-[4/3] bg-neutral-950 p-2 border-y-8 border-black border-dashed flex flex-col justify-between cursor-pointer rounded-md shadow-2xl"
                >
                  <div className="w-full h-full overflow-hidden rounded relative bg-neutral-950">
                    <GalleryMedia
                      src={photo}
                      alt={`Filmstrip photo ${idx + 1}`}
                      transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-60 pointer-events-none" />
                    {renderFitFrameButton(idx)}
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 z-10 flex flex-col items-center bg-black/70 px-2 py-1 rounded-lg border border-amber-500/20 pointer-events-none">
                    <span className="font-moul text-[9px] text-amber-300 tracking-wide text-center line-clamp-1">
                      {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* 9. Luxury Golden Vintage Frame Layout */}
        {layoutStyle === 'luxury-gold' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 max-w-4xl mx-auto px-4">
            {photos.map((photo, idx) => (
              <motion.div
                key={idx}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedIdx(idx)}
                className="relative group cursor-pointer"
              >
                {/* Vintage Golden Frame Decoration */}
                <div className={`absolute -inset-4 border-2 border-amber-500/20 rounded-3xl pointer-events-none transition-all duration-500 group-hover:border-amber-400/40 group-hover:scale-105`} />
                
                {/* Main Content Container with Elegant Border */}
                <div className={`relative p-3 rounded-2xl ${
                  theme === 'light'
                    ? 'bg-white shadow-[0_20px_50px_rgba(217,119,6,0.1)] border-4 border-amber-300 ring-1 ring-amber-400/20'
                    : 'bg-neutral-900 shadow-[0_20px_50px_rgba(0,0,0,0.8)] border-4 border-amber-500/30 ring-1 ring-amber-400/10'
                }`}>
                  {/* Inner Content with Picture */}
                  <div className="relative aspect-[4/5] rounded-xl overflow-hidden shadow-inner bg-neutral-950">
                    <GalleryMedia
                      src={photo}
                      alt={`Luxury photo ${idx + 1}`}
                      transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                      className="w-full h-full object-cover transition-transform duration-300"
                    />
                    
                    {/* Corner Ornaments */}
                    <div className="absolute top-2 left-2 w-6 h-6 border-t-2 border-l-2 border-amber-400/60 rounded-tl-lg pointer-events-none" />
                    <div className="absolute top-2 right-2 w-6 h-6 border-t-2 border-r-2 border-amber-400/60 rounded-tr-lg pointer-events-none" />
                    <div className="absolute bottom-2 left-2 w-6 h-6 border-b-2 border-l-2 border-amber-400/60 rounded-bl-lg pointer-events-none" />
                    <div className="absolute bottom-2 right-2 w-6 h-6 border-b-2 border-r-2 border-amber-400/60 rounded-br-lg pointer-events-none" />
                    
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                    {renderFitFrameButton(idx)}
                  </div>
                  
                  {/* Elegant Floating Caption */}
                  <div className="mt-4 text-center px-2">
                    <p className="font-moul text-xs sm:text-sm tracking-widest leading-relaxed mb-1" style={{ color: primaryColor }}>
                      {gallery_photo_captions[idx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${idx + 1}` : `Memory Frame #${idx + 1}`)}
                    </p>
                    <div className="w-12 h-0.5 mx-auto bg-gradient-to-r from-transparent via-amber-500 to-transparent opacity-60" />
                  </div>
                </div>

                {/* Index Indicator */}
                <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-amber-950 flex items-center justify-center font-mono font-bold text-xs shadow-lg border border-amber-300/40 z-10 pointer-events-none">
                  {idx + 1}
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* 10. Magazine Vibe Layout */}
        {layoutStyle === 'magazine-vibe' && (
          <div className="flex flex-col gap-12 max-w-4xl mx-auto px-4">
            {photos.map((photo, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: isEven ? -50 : 50 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-100px" }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  onClick={() => setSelectedIdx(idx)}
                  className={`flex flex-col ${isEven ? 'md:flex-row' : 'md:flex-row-reverse'} gap-6 items-center group cursor-pointer`}
                >
                  <div className="relative w-full md:w-3/5 aspect-[4/3] overflow-hidden rounded-sm shadow-2xl border-[12px] border-white ring-1 ring-neutral-200 bg-neutral-950">
                    <GalleryMedia
                      src={photo}
                      alt={`Magazine photo ${idx + 1}`}
                      transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                      className="w-full h-full object-cover grayscale-[0.2] group-hover:grayscale-0 transition-all duration-300"
                    />
                    <div className="absolute top-4 left-4 mix-blend-difference text-white/90 font-serif text-4xl opacity-40 pointer-events-none">
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                    {renderFitFrameButton(idx)}
                  </div>
                  <div className="w-full md:w-2/5 text-left md:px-4">
                    <div className="h-px w-12 bg-amber-500 mb-4" />
                    <h3 className="font-moul text-sm sm:text-base mb-3 leading-relaxed" style={{ color: primaryColor }}>
                      {gallery_photo_captions[idx] || (language === 'kh' ? `អនុស្សាវរីយ៍ដ៏ស្រស់ស្អាតទី ${idx + 1}` : `Beautiful Memory Frame #${idx + 1}`)}
                    </h3>
                    <p className={`text-xs ${theme === 'light' ? 'text-neutral-600' : 'text-neutral-400'} font-khmer leading-relaxed opacity-80`}>
                      {language === 'kh' 
                        ? 'រាល់រូបភាពនីមួយៗគឺជាការចងចាំដែលមិនអាចបំភ្លេចបានក្នុងថ្ងៃដ៏វិសេសវិសាលនេះ។' 
                        : 'Every captured moment is a timeless treasure from this special celebration of love.'}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* 11. Heart Mosaic Layout */}
        {layoutStyle === 'heart-mosaic' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-w-5xl mx-auto px-4">
            {photos.map((photo, idx) => (
              <motion.div
                key={idx}
                whileHover={{ scale: 1.05, rotate: idx % 2 === 0 ? 3 : -3 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedIdx(idx)}
                className="relative cursor-pointer"
              >
                <div className={`relative aspect-square overflow-hidden bg-neutral-950 shadow-xl transition-all duration-500 ${
                  idx % 3 === 0 ? 'rounded-[30%_70%_70%_30%/30%_30%_70%_70%]' : 
                  idx % 3 === 1 ? 'rounded-full' : 'rounded-2xl'
                } ${
                  theme === 'light' ? 'border-4 border-white' : 'border-4 border-neutral-800'
                }`}>
                  <GalleryMedia
                    src={photo}
                    alt={`Heart mosaic photo ${idx + 1}`}
                    transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-amber-500/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </div>
                {renderFitFrameButton(idx)}
                <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-white text-rose-500 shadow-md flex items-center justify-center border border-rose-100 pointer-events-none">
                  <Heart className="w-4 h-4 fill-current" />
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* 12. Parallax Scroll List Layout */}
        {layoutStyle === 'parallax-scroll' && (
          <div className="flex flex-col gap-24 max-w-3xl mx-auto px-4 py-10">
            {photos.map((photo, idx) => (
              <div key={idx} className="relative group cursor-pointer" onClick={() => setSelectedIdx(idx)}>
                <div className="relative h-[400px] overflow-hidden rounded-3xl shadow-2xl border-2 border-white/10 bg-neutral-950">
                  <GalleryMedia
                    src={photo}
                    alt={`Parallax photo ${idx + 1}`}
                    transform={resolvePhotoTransform(gallery_photo_transforms, idx, photos[idx])}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/80 pointer-events-none" />
                  {renderFitFrameButton(idx)}
                  
                  <div className="absolute bottom-8 left-8 right-8 text-left pointer-events-none">
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                    >
                      <span className="inline-block px-3 py-1 rounded-full bg-amber-500 text-amber-950 text-[10px] font-bold mb-3">
                        MOMENT {idx + 1}
                      </span>
                      <h3 className="font-moul text-white text-lg sm:text-xl drop-shadow-lg">
                        {gallery_photo_captions[idx] || (language === 'kh' ? `ការចងចាំដ៏មានន័យទី ${idx + 1}` : `Meaningful Memory #${idx + 1}`)}
                      </h3>
                    </motion.div>
                  </div>
                </div>
                
                {/* Decorative Elements */}
                <div className="absolute -top-6 -left-6 w-20 h-20 border-t-2 border-l-2 border-amber-500/30 rounded-tl-3xl -z-10 group-hover:-top-8 group-hover:-left-8 transition-all duration-500 pointer-events-none" />
                <div className="absolute -bottom-6 -right-6 w-20 h-20 border-b-2 border-r-2 border-amber-500/30 rounded-br-3xl -z-10 group-hover:-bottom-8 group-hover:-right-8 transition-all duration-500 pointer-events-none" />
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 text-center space-y-1.5">
          <p className={`text-xs ${theme === 'light' ? 'text-amber-900/80 font-medium' : 'text-neutral-400'} font-khmer`}>
            {language === 'kh' ? '🔍 ចុចលើរូបភាពដើម្បីមើលទំហំធំពេញអេក្រង់ (Click to view full size)' : '🔍 Click any photo to view full size'}
          </p>
          {onUpdatePhotoTransform && (
            <p className={`text-[11px] font-khmer font-semibold ${theme === 'light' ? 'text-amber-800' : 'text-amber-300/90'}`}>
              {language === 'kh'
                ? '💡 ប្រសិនបើរូបភាពមិនសមនឹងស៊ុម សូមចុចប៊ូតុង "កែស៊ុមរូប" នៅលើរូបនីមួយៗ ដើម្បីពង្រីក/បង្រួម ឬរំកិលរូបឱ្យសមនឹងស៊ុម'
                : '💡 If a picture does not fit its frame, click "Fit Frame" on the corner of any photo to zoom, pan, or fit original size'}
            </p>
          )}
        </div>
      </motion.div>

      {/* Interactive Frame Fit & Position Adjuster Modal */}
      <AnimatePresence>
        {fittingIdx !== null && onUpdatePhotoTransform && photos[fittingIdx] && (() => {
          const currentTransform = resolvePhotoTransform(gallery_photo_transforms, fittingIdx, photos[fittingIdx]);
          const isBentoBig = Math.floor(fittingIdx / 2) % 2 === 0 ? (fittingIdx % 2 === 0) : (fittingIdx % 2 !== 0);
          const previewAspectClass =
            layoutStyle === 'bento'
              ? isBentoBig
                ? 'aspect-[8/5] max-w-md'
                : 'aspect-[4/5] max-w-[240px]'
              : layoutStyle === 'grid' || layoutStyle === 'polaroid-grid' || layoutStyle === 'heart-mosaic'
              ? 'aspect-square max-w-[260px]'
              : layoutStyle === 'circular' || layoutStyle === 'carousel' || layoutStyle === 'luxury-gold'
              ? 'aspect-[3/4] max-w-[240px]'
              : 'aspect-[4/3] max-w-sm';

          const clampZoom = (z: number) => Math.round(Math.min(3, Math.max(0.5, z)) * 100) / 100;

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
              onClick={() => setFittingIdx(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-lg rounded-3xl border p-4 sm:p-5 shadow-2xl space-y-4 text-left max-h-[92vh] overflow-y-auto ${
                  theme === 'light'
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-neutral-950 border-amber-500/40 text-amber-100'
                }`}
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 border-b pb-3 border-amber-500/20">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center shadow">
                      <Sliders className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-moul text-amber-400">
                        {language === 'kh'
                          ? `កែតម្រូវរូបភាពឱ្យសមនឹងស៊ុមទី #${fittingIdx + 1}`
                          : `Adjust Picture to Fit Frame #${fittingIdx + 1}`}
                      </h3>
                      <p className={`text-[11px] font-khmer ${theme === 'light' ? 'text-neutral-600' : 'text-neutral-400'}`}>
                        {language === 'kh'
                          ? 'ពង្រីក បង្រួម រំកិល ឬបង្ហាញរូបពេញទំហំដើមក្នុងស៊ុម'
                          : 'Zoom in/out, move position, or show full uncropped picture'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFittingIdx(null)}
                    className="p-1.5 rounded-full bg-black/40 hover:bg-amber-400 text-amber-300 hover:text-amber-950 border border-amber-500/30 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Frame Switcher (#1, #2, #3, #4...) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <span className="text-[11px] font-khmer font-bold shrink-0 mr-1 opacity-80">
                    {language === 'kh' ? 'ជ្រើសរើសស៊ុម៖' : 'Select Frame:'}
                  </span>
                  {photos.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFittingIdx(idx)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer shrink-0 ${
                        fittingIdx === idx
                          ? 'bg-amber-400 text-amber-950 border-amber-300 shadow'
                          : theme === 'light'
                          ? 'bg-white text-amber-900 border-amber-200 hover:border-amber-400'
                          : 'bg-neutral-900 text-amber-300 border-amber-500/25 hover:border-amber-400/50'
                      }`}
                    >
                      #{idx + 1}
                    </button>
                  ))}
                </div>

                {/* Live Frame Preview matching exact frame aspect ratio */}
                <div className="bg-black/60 rounded-2xl p-3 border border-amber-500/25">
                  <div className="flex items-center justify-between text-[11px] font-khmer mb-2">
                    <span className="text-amber-300 font-bold">
                      {language === 'kh' ? `មើលគំរូស៊ុមទី #${fittingIdx + 1} (Live Frame Preview)` : `Frame #${fittingIdx + 1} Live Preview`}
                    </span>
                    <span className="text-amber-400/80 font-mono text-[10px]">
                      {layoutStyle === 'bento' ? (isBentoBig ? 'Wide Frame (8:5)' : 'Portrait Frame (4:5)') : layoutStyle}
                    </span>
                  </div>
                  <div className={`relative mx-auto w-full ${previewAspectClass} rounded-2xl overflow-hidden border-2 border-amber-400 bg-neutral-950 shadow-xl`}>
                    <GalleryMedia
                      src={photos[fittingIdx]}
                      alt={`Preview frame #${fittingIdx + 1}`}
                      transform={currentTransform}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* Fit Mode Toggle: Fill Frame (Cover) vs Fit Full Original (Contain) */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-khmer font-bold">
                    {language === 'kh' ? '១. ជ្រើសរើសទម្រង់ដាក់រូបក្នុងស៊ុម (Fit Mode):' : '1. Choose Frame Fit Mode:'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePhotoTransform(fittingIdx, {
                          ...currentTransform,
                          fit: 'cover',
                        })
                      }
                      className={`px-3 py-2 rounded-xl border text-xs font-khmer font-bold transition-all cursor-pointer ${
                        currentTransform.fit === 'cover'
                          ? 'bg-amber-400 text-amber-950 border-amber-300 shadow'
                          : theme === 'light'
                          ? 'bg-white text-neutral-700 border-amber-200 hover:border-amber-400'
                          : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-amber-500/40'
                      }`}
                    >
                      ពេញស៊ុម (Fill Frame)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePhotoTransform(fittingIdx, {
                          ...currentTransform,
                          fit: 'contain',
                        })
                      }
                      className={`px-3 py-2 rounded-xl border text-xs font-khmer font-bold transition-all cursor-pointer ${
                        currentTransform.fit === 'contain'
                          ? 'bg-amber-400 text-amber-950 border-amber-300 shadow'
                          : theme === 'light'
                          ? 'bg-white text-neutral-700 border-amber-200 hover:border-amber-400'
                          : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-amber-500/40'
                      }`}
                    >
                      រូបពេញទំហំដើម (Fit Full Original)
                    </button>
                  </div>
                </div>

                {/* Zoom Slider (50% - 300%) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-khmer">
                    <span className="font-bold flex items-center gap-1.5">
                      <ZoomIn className="w-3.5 h-3.5 text-amber-400" />
                      <span>{language === 'kh' ? '២. ពង្រីក / បង្រួមរូប (Zoom In / Out):' : '2. Zoom In / Zoom Out:'}</span>
                    </span>
                    <span className="font-mono font-bold text-amber-400">
                      {Math.round(currentTransform.zoom * 100)}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePhotoTransform(fittingIdx, {
                          ...currentTransform,
                          zoom: clampZoom(currentTransform.zoom - 0.1),
                        })
                      }
                      className="p-2 rounded-xl border border-amber-500/30 bg-black/40 hover:bg-amber-500/20 text-amber-300 cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.02}
                      value={currentTransform.zoom}
                      onChange={(e) =>
                        onUpdatePhotoTransform(fittingIdx, {
                          ...currentTransform,
                          zoom: parseFloat(e.target.value),
                        })
                      }
                      className="flex-1 accent-amber-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePhotoTransform(fittingIdx, {
                          ...currentTransform,
                          zoom: clampZoom(currentTransform.zoom + 0.1),
                        })
                      }
                      className="p-2 rounded-xl border border-amber-500/30 bg-black/40 hover:bg-amber-500/20 text-amber-300 cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Horizontal & Vertical Offset Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-khmer">
                      <span className="flex items-center gap-1 font-semibold">
                        <Move className="w-3 h-3 text-amber-400" />
                        <span>{language === 'kh' ? 'រំកិលឆ្វេង / ស្តាំ (Left / Right)' : 'Move Left / Right'}</span>
                      </span>
                      <span className="font-mono text-amber-400">{Math.round(currentTransform.offsetX)}%</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      step={1}
                      value={currentTransform.offsetX}
                      onChange={(e) =>
                        onUpdatePhotoTransform(fittingIdx, {
                          ...currentTransform,
                          offsetX: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-khmer">
                      <span className="flex items-center gap-1 font-semibold">
                        <Move className="w-3 h-3 text-amber-400" />
                        <span>{language === 'kh' ? 'រំកិលលើ / ក្រោម (Up / Down)' : 'Move Up / Down'}</span>
                      </span>
                      <span className="font-mono text-amber-400">{Math.round(currentTransform.offsetY)}%</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      step={1}
                      value={currentTransform.offsetY}
                      onChange={(e) =>
                        onUpdatePhotoTransform(fittingIdx, {
                          ...currentTransform,
                          offsetY: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-500/20">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePhotoTransform(fittingIdx, {
                        zoom: 1,
                        offsetX: 0,
                        offsetY: 0,
                        fit: 'cover',
                      })
                    }
                    className="px-3 py-2 rounded-xl border border-amber-500/30 bg-black/30 hover:bg-amber-500/20 text-amber-300 text-xs font-khmer font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{language === 'kh' ? 'កំណត់ដើមវិញ (Reset)' : 'Reset Default'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFittingIdx(null)}
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-khmer font-bold shadow-lg cursor-pointer"
                  >
                    {language === 'kh' ? 'រួចរាល់ (Done)' : 'Done'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {selectedIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setSelectedIdx(null)}
          >
            {/* Left Prev Button */}
            <button
              onClick={e => {
                e.stopPropagation();
                setSelectedIdx((selectedIdx - 1 + photos.length) % photos.length);
              }}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-50 p-2.5 rounded-full bg-black/50 hover:bg-black/80 text-amber-300 border border-amber-500/30 transition-colors"
              title="Previous"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {/* Image Container */}
            <motion.div
              key={selectedIdx}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              className="relative max-w-4xl w-full max-h-[90vh] md:max-h-[85vh] rounded-2xl overflow-hidden shadow-2xl border border-amber-500/30 bg-black/40"
              onClick={e => e.stopPropagation()}
            >
               {/* Small Close Icon Button near the picture */}
               <button
                 onClick={() => setSelectedIdx(null)}
                 className="absolute top-3 right-3 z-50 p-2 rounded-full bg-black/70 hover:bg-amber-500 text-amber-300 hover:text-neutral-950 border border-amber-500/30 transition-all duration-300 transform hover:scale-105 active:scale-95 shadow-lg"
                 title="Close"
               >
                 <X className="w-5 h-5" />
               </button>

               {isVideoMedia(photos[selectedIdx]) ? (
                 <video
                   src={photos[selectedIdx]}
                   controls
                   autoPlay
                   loop
                   playsInline
                   className="w-full h-auto max-h-[90vh] md:max-h-[85vh] object-contain rounded-2xl mx-auto"
                 />
               ) : (
                 <img
                   src={photos[selectedIdx]}
                   alt={`Photo ${selectedIdx + 1}`}
                   className="w-full h-auto max-h-[90vh] md:max-h-[85vh] object-contain rounded-2xl mx-auto"
                   referrerPolicy="no-referrer"
                 />
               )}
               {/* Elegant Lightbox Caption */}
               <div className="absolute bottom-12 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-black/80 text-amber-300 text-xs font-moul border border-amber-400/20 shadow-lg text-center max-w-[85%] line-clamp-1">
                 {gallery_photo_captions[selectedIdx] || (language === 'kh' ? `រូបភាពអនុស្សាវរីយ៍ទី ${selectedIdx + 1}` : `Memory Frame #${selectedIdx + 1}`)}
               </div>

              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/70 text-amber-300 text-xs font-mono border border-amber-400/20">
                {selectedIdx + 1} / {photos.length}
              </div>
            </motion.div>

            {/* Right Next Button */}
            <button
              onClick={e => {
                e.stopPropagation();
                setSelectedIdx((selectedIdx + 1) % photos.length);
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-50 p-2.5 rounded-full bg-black/50 hover:bg-black/80 text-amber-300 border border-amber-500/30 transition-colors"
              title="Next"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
