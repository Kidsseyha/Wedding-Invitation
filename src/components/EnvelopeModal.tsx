import { ThemeMode } from "./ThemeToggle";
import { useState, useEffect, useRef, type FormEvent, type ChangeEvent, type MouseEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  Heart,
  Sparkles,
  MailOpen,
  Edit3,
  Check,
  X,
  User,
  UserPlus,
  ChevronDown,
  ChevronRight,
  Users,
  Bookmark,
  Music,
  Volume2,
  VolumeX,
  SkipForward,
  Camera,
  Trash2,
  Globe,
  Cake,
  Home,
  ChevronsRight,
  Gift,
  MapPin,
  Calendar,
  Clock,
  Star,
  Palette,
  RotateCw,
  RotateCcw,
} from 'lucide-react';
import { Language, WeddingEvent } from '../types';
import { getSavedGuests, GuestPreset } from '../data/guests';
import { fetchGuestsFromFirebase, subscribeToGuests } from '../lib/firebaseGuests';
import { extractScopeFromEventId, normalizeGuestEventId, resolveUserScope } from '../lib/userScope';
import { decodeKhmerQueryValue, resolveKhmerFontFamily } from '../lib/shareUrl';
import RoyalGoldRibbonBanner from './RoyalGoldRibbonBanner';
import IntertwinedRibbonHearts from './IntertwinedRibbonHearts';
import RingIcon from './RingIcon';
import BeautifulButterflies from './BeautifulButterflies';
import FloatingEngagementRingsAndSparkles from './FloatingEngagementRingsAndSparkles';
import FloatingBalloonsAndGifts from './FloatingBalloonsAndGifts';
import weddingArchBg from '../assets/images/wedding_arch_bg_1790321830759.jpg';
const khmerRoyalGoldWeddingCover = '/assets/images/white_arch_columns_wedding_cover_1790394461049.jpg';
import {
  KhmerCornerKbach,
  RoyalWeddingMonogram,
  KhmerDividerKbach,
  RoyalWaxSealEmblem,
  CameoFloralWeddingEmblem,
  KhmerWeddingTitleWithBotanicalFlourish,
  HangingGarlandsOverlay,
  VintageScallopedGuestPlaque,
  KhmerRoyalGoldenGuestPlaque,
  AngkorTemplePillarsOverlay,
  RomanticRoseGardenArchOverlay,
  RoseGoldAnniversaryCalligraphy,
  RoseGoldOrnateGuestPlaque,
  TheapKhmerTemplate1WaxSeal,
  TheapKhmerBotanicalBranches,
  TheapKhmerCover1ArchOverlay,
  RoseGoldBeveledOpenButton,
  KhmerGoldenTeardropLocket,
  GoldenGlitterPlayButton,
  CircularPlayOpenButton,
  FiligreeGoldOrnamentDivider,
  FiligreeGoldCircularMonogramCrest,
  FiligreeGoldPillOpenButton,
  FiligreeGoldOvalMonogramCrest,
  ModernWeddingScallopedOpenButton,
  ModernWeddingCrystalOctagonCrest,
  ModernWeddingFullCrystalRococoFrame,
  ModernWeddingFloralCalendarCover,
  KhmerRoyalModernWeddingCover,
  ShapedTitleText,
  getKhmerInitial,
} from './KhmerRoyalOrnament';
import TheapKhmerTemplate15Cover from './TheapKhmerTemplate15Cover';
import KhmerNatureHousewarmingCover, { khmerNatureBg } from './KhmerNatureHousewarmingCover';
import KhmerStoryAnniversaryCover, { khmerAnnivSilkBg } from './KhmerStoryAnniversaryCover';
import { getFirstNameInitial, resolveMonogramFontFamily } from '../utils/monogramHelpers';

interface EnvelopeModalProps {
  isOpen: boolean;
  onOpen: () => void;
  guestName: string;
  onUpdateGuestName?: (newName: string) => void;
  onOpenAddGuestModal?: () => void;
  groom: string;
  bride: string;
  groomEn?: string;
  brideEn?: string;
  singlePerson?: boolean;
  id?: string;
  ownerId?: string;
  templateId?: string;
  eventType?: string;
  name?: string;
  language: Language;
  isAdmin?: boolean;
  coverBackground?: string;
  eventImage?: string;
  primaryColor?: string;
  textColor?: string;
  envelopeFrame?: string;
  envelopeHeaderImage?: string;
  onUpdateEnvelopeHeaderImage?: (url: string) => void;
  mainTitleKh?: string;
  mainTitleEn?: string;
  coverSubtitleKh?: string;
  coverSubtitleEn?: string;
  invitationSubtitleKh?: string;
  invitationSubtitleEn?: string;
  invitationTitleKh?: string;
  invitationTitleEn?: string;
  coverEnNameColor?: string;
  coverEnFontFamily?: string;
  coverMonogramGroom?: string;
  coverMonogramBride?: string;
  coverMonogramLang?: 'kh' | 'en';
  coverMonogramFontFamily?: string;
  coverMonogramFontFamilyEn?: string;
  coverMonogramColor?: string;
  coverMonogramFontSize?: string;
  eventDate?: string;
  eventTime?: string;
  eventLocation?: string;
  eventLocationEn?: string;
  mapUrl?: string;
  titleTextShape?: 'straight' | 'arch-up' | 'arch-down' | 'wave';
  guestNameColor?: string;
  guestNameFontFamily?: string;
  guestNameFontSize?: string;
  envelopeThemeColor?: string;
  guestFrameStyle?: string;
  anniversaryMilestone?: string;
  anniversaryMilestoneEn?: string;
  storyStartYear?: string;
  guestLabelText?: string;
  guestLabelTextEn?: string;
  invitationMessageKh?: string;
  invitationMessageEn?: string;
  eventData?: WeddingEvent;
  onSaveAnniversaryInfo?: (updatedEvent: WeddingEvent) => Promise<void> | void;
  allowQuickEdit?: boolean;
  onRequireAdminAuth?: (onSuccess: () => void) => void;
  onOpenDesignTab?: () => void;
  onToggleLanguage?: () => void;
  theme?: ThemeMode;
}

import { compressImageFile } from '../utils/imageCompressor';

// Compress image via canvas to prevent database quota errors
function compressImage(file: File, maxWidth = 800, maxHeight = 800, quality = 0.68): Promise<string> {
  return compressImageFile(file, { maxWidth, maxHeight, quality });
}

export default function EnvelopeModal({
  isOpen,
  onOpen,
  guestName: rawGuestName,
  onUpdateGuestName,
  onOpenAddGuestModal,
  groom,
  bride,
  groomEn,
  brideEn,
  singlePerson,
  id,
  ownerId: propOwnerId,
  templateId,
  eventType,
  name,
  language,
  isAdmin = false,
  coverBackground,
  eventImage,
  primaryColor = '#f5b80f',
  textColor = '#f5b80f',
  envelopeFrame,
  envelopeHeaderImage,
  onUpdateEnvelopeHeaderImage,
  mainTitleKh,
  mainTitleEn,
  coverSubtitleKh,
  coverSubtitleEn,
  invitationSubtitleKh,
  invitationSubtitleEn,
  invitationTitleKh,
  invitationTitleEn,
  coverEnNameColor,
  coverEnFontFamily,
  coverMonogramGroom,
  coverMonogramBride,
  coverMonogramLang,
  coverMonogramFontFamily,
  coverMonogramFontFamilyEn,
  coverMonogramColor,
  coverMonogramFontSize,
  eventDate,
  eventTime,
  eventLocation,
  eventLocationEn,
  mapUrl,
  titleTextShape,
  guestNameColor = '#364153',
  guestNameFontFamily,
  guestNameFontSize,
  envelopeThemeColor,
  guestFrameStyle,
  anniversaryMilestone,
  anniversaryMilestoneEn,
  storyStartYear,
  guestLabelText,
  guestLabelTextEn,
  invitationMessageKh,
  invitationMessageEn,
  eventData,
  onSaveAnniversaryInfo,
  allowQuickEdit,
  onRequireAdminAuth,
  onOpenDesignTab,
  onToggleLanguage,
  theme = 'dark',
}: EnvelopeModalProps) {
  const guestName = decodeKhmerQueryValue(rawGuestName) || rawGuestName;
  const activeEnvelopeColor = envelopeThemeColor || '#6c2925';
  const plaqueStyle = guestFrameStyle || 'rose-gold';
  const GuestPlaqueWrapper = (plaqueStyle === 'royal-gold' || plaqueStyle === 'vintage-leaf')
    ? KhmerRoyalGoldenGuestPlaque
    : (plaqueStyle === 'vintage' || plaqueStyle === 'vintage-scallop')
    ? VintageScallopedGuestPlaque
    : RoseGoldOrnateGuestPlaque;
  const [isOpening, setIsOpening] = useState(false);
  const [isEditingGuest, setIsEditingGuest] = useState(false);
  const [tempGuestName, setTempGuestName] = useState(guestName);
  const [savedGuestsList, setSavedGuestsList] = useState<GuestPreset[]>([]);
  const [currentGuestInfo, setCurrentGuestInfo] = useState<GuestPreset | null>(null);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [isWaxFlapOpen, setIsWaxFlapOpen] = useState(false);
  const [isGiftSurpriseOpen, setIsGiftSurpriseOpen] = useState(false);
  const [isLocationExpanded, setIsLocationExpanded] = useState(false);
  const [screenRotation, setScreenRotation] = useState<0 | 90 | 180 | 270>(0);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));
  const envelopeCardRef = useRef<HTMLDivElement>(null);
  const [cardBounds, setCardBounds] = useState<{ width: number; height: number }>({ width: 440, height: 680 });

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const syncViewportAndCard = () => {
      setViewportSize({ width: window.innerWidth, height: window.innerHeight });
      if (envelopeCardRef.current) {
        const w = envelopeCardRef.current.offsetWidth;
        const h = envelopeCardRef.current.offsetHeight;
        if (w > 0 && h > 0) {
          setCardBounds((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        }
      }
    };
    syncViewportAndCard();
    const rafId = window.requestAnimationFrame(syncViewportAndCard);
    window.addEventListener('resize', syncViewportAndCard);
    window.addEventListener('orientationchange', syncViewportAndCard);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && envelopeCardRef.current) {
      ro = new ResizeObserver(() => {
        if (envelopeCardRef.current) {
          const w = envelopeCardRef.current.offsetWidth;
          const h = envelopeCardRef.current.offsetHeight;
          if (w > 0 && h > 0) {
            setCardBounds((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
          }
        }
      });
      ro.observe(envelopeCardRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncViewportAndCard);
      window.removeEventListener('orientationchange', syncViewportAndCard);
      ro?.disconnect();
    };
  }, [isOpen, eventType, language, guestName]);

  const isLandscapeViewport = viewportSize.width > viewportSize.height;
  const isCompactLandscapePhone = isLandscapeViewport && viewportSize.height <= 580;
  const isQuarterTurn = screenRotation === 90 || screenRotation === 270;
  const safeCardW = Math.max(260, cardBounds.width || 420);
  const safeCardH = Math.max(360, cardBounds.height || 660);
  const availRotateW = Math.max(240, viewportSize.width - 28);
  const availRotateH = Math.max(240, viewportSize.height - (isAdmin ? 156 : 128));
  const rotationFitScale = isQuarterTurn
    ? Math.max(0.36, Math.min(1, availRotateW / safeCardH, availRotateH / safeCardW))
    : 1;
  const rotationStageHeightPx = isQuarterTurn ? Math.round(safeCardW * rotationFitScale + 14) : undefined;

  const handleCycleScreenRotation = () => {
    setScreenRotation((prev) => ((prev + 90) % 360) as 0 | 90 | 180 | 270);
  };

  const handleGiftClick = () => {
    setIsGiftSurpriseOpen(true);
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.5 },
        colors: ['#2dd4bf', '#fde047', '#38bdf8', '#f43f5e', '#ffffff'],
      });
    } catch {}
    setTimeout(() => {
      setIsGiftSurpriseOpen(false);
    }, 4000);
  };

  const eventTypeLower = (eventType || '').toLowerCase();
  const idLower = (id || '').toLowerCase();
  const templateIdLower = (templateId || eventData?.templateId || '').toLowerCase();
  const nameLower = (name || '').toLowerCase();
  const resolvedGuestFontFamily = resolveKhmerFontFamily(guestNameFontFamily) || guestNameFontFamily;
  const resolvedMonogramFontFamily = coverMonogramFontFamily;
  const effectiveMonogramLang = coverMonogramLang || language || 'kh';
  const isKhmerMonogram = effectiveMonogramLang === 'kh';
  const groomInit =
    (coverMonogramGroom && coverMonogramGroom.trim()) ||
    (isKhmerMonogram
      ? getFirstNameInitial(groom, groomEn, 'ម')
      : getFirstNameInitial(groomEn, groom, 'M'));
  const brideInit =
    (coverMonogramBride && coverMonogramBride.trim()) ||
    (isKhmerMonogram
      ? getFirstNameInitial(bride, brideEn, 'វ')
      : getFirstNameInitial(brideEn, bride, 'V'));
  const isLatinMonogram =
    /^[A-Za-z0-9.\s]+$/.test(groomInit) && (Boolean(singlePerson) || /^[A-Za-z0-9.\s]+$/.test(brideInit));
  const monogramFontFamily = resolveMonogramFontFamily(
    effectiveMonogramLang,
    resolvedMonogramFontFamily,
    coverMonogramFontFamilyEn,
    isLatinMonogram
  );
  const monogramColor =
    coverMonogramColor || (theme === 'light' ? '#9c732d' : primaryColor || '#f5b80f');
  const monogramSizePx = parseInt(coverMonogramFontSize || '34', 10) || 34;

  const isAnniversary = eventTypeLower === 'anniversary' || idLower.includes('anniversary') || templateIdLower.includes('anniversary') || nameLower.includes('ខួបអាពាហ៍ពិពាហ៍') || nameLower.includes('anniversary');
  const isBirthday = !isAnniversary && (eventTypeLower === 'birthday' || idLower.includes('birthday') || templateIdLower.includes('birthday') || nameLower.includes('ខួបកំណើត') || nameLower.includes('birthday'));
  const isEngagement = eventTypeLower === 'engagement' || idLower.includes('engagement') || templateIdLower.includes('engagement') || nameLower.includes('ភ្ជាប់ពាក្យ') || nameLower.includes('engage');
  const isHousewarming = eventTypeLower === 'housewarming' || idLower.includes('housewarming') || templateIdLower.includes('housewarming') || nameLower.includes('ឡើងផ្ទះ') || nameLower.includes('house');

  // Directly pull from ចំណងជើងធំ (Main Title) first, or coverSubtitle for Anniversary story headings
  let subtitleKh = isAnniversary
    ? (coverSubtitleKh?.trim() || mainTitleKh?.trim())
    : (mainTitleKh?.trim() || coverSubtitleKh?.trim());
  if (!subtitleKh || (isBirthday && (subtitleKh === 'សូមគោរពអញ្ជើញ' || subtitleKh === 'សិរីសួស្តី អាពាហ៍ពិពាហ៍' || subtitleKh === 'រីករាយថ្ងៃកំណើត'))) {
    subtitleKh = isBirthday
      ? 'រីករាយពិធីខួបកំណើត'
      : isAnniversary
      ? 'ពិធីខួបអាពាហ៍ពិពាហ៍'
      : isEngagement
      ? 'ពិធីភ្ជាប់ពាក្យ'
      : isHousewarming
      ? 'ពិធីឡើងគេហដ្ឋានថ្មី'
      : 'សិរីសួស្តី អាពាហ៍ពិពាហ៍';
  }

  if (subtitleKh === 'រីករាយថ្ងៃកំណើត') {
    subtitleKh = 'រីករាយពិធីខួបកំណើត';
  }

  const subtitleEn = (isAnniversary
    ? (coverSubtitleEn?.trim() || mainTitleEn?.trim())
    : (mainTitleEn?.trim() || coverSubtitleEn?.trim())) || (isBirthday
    ? 'HAPPY BIRTHDAY INVITATION'
    : isAnniversary
    ? 'Wedding Anniversary Story'
    : isEngagement
    ? 'ENGAGEMENT INVITATION'
    : isHousewarming
    ? 'HOUSEWARMING INVITATION'
    : 'ROYAL WEDDING INVITATION');

  const isWeddingStyle = !isBirthday && !isEngagement && !isHousewarming;
  const isModernWedding = isWeddingStyle && (idLower.includes('modern') || templateIdLower.includes('modern') || nameLower.includes('សម័យ') || nameLower.includes('modern'));
  const isTraditionalWedding = isWeddingStyle && !isModernWedding;

  // Information label / subtitle customized from Design (ការរចនា)
  const ribbonLabel = language === 'kh'
    ? (isAnniversary
        ? (guestLabelText?.trim() || invitationSubtitleKh?.trim() || 'សូមគោរពអញ្ជើញចូលរួមអបអរសាទរ')
        : isBirthday || isHousewarming
        ? (invitationSubtitleKh?.trim() || invitationTitleKh?.trim() || (isBirthday ? 'សូមគោរពអញ្ជើញចូលរួមពិធីខួបកំណើត' : 'សូមគោរពអញ្ជើញចូលរួមពិធីឡើងគេហដ្ឋានថ្មី'))
        : (invitationSubtitleKh?.trim() || 'សូមគោរពអញ្ជើញ'))
    : (isAnniversary
        ? (guestLabelTextEn?.trim() || (invitationSubtitleEn && invitationSubtitleEn.trim().length <= 60 ? invitationSubtitleEn.trim() : '') || 'Cordially Invited to Celebrate With Us')
        : isBirthday || isHousewarming
        ? (invitationSubtitleEn?.trim() || invitationTitleEn?.trim() || (isBirthday ? 'Cordially Invited to Birthday Party' : 'Cordially Invited to Housewarming Blessing'))
        : (invitationSubtitleEn?.trim() || 'Cordially Invited'));

  const resolvedPortraitCandidate = [eventImage, eventData?.image, eventData?.config?.image, eventData?.cover_image].find(
    (u) => typeof u === 'string' && !['', 'none', 'null', 'undefined', 'false'].includes(u.trim().toLowerCase())
  ) || '';
  const hasCustomMainPortrait =
    Boolean(resolvedPortraitCandidate) &&
    !resolvedPortraitCandidate.includes('free-background') &&
    !resolvedPortraitCandidate.includes('default') &&
    !resolvedPortraitCandidate.includes('white_arch_columns') &&
    !resolvedPortraitCandidate.includes('photo-1513151233558') &&
    !resolvedPortraitCandidate.includes('photo-1519741497674') &&
    !resolvedPortraitCandidate.includes('image_6e49a03a.png') &&
    !resolvedPortraitCandidate.includes('khmer_housewarming_villa_emblem') &&
    !resolvedPortraitCandidate.includes('khmer_anniversary_story_emblem');

  const hasExplicitCoverBg =
    Boolean(coverBackground) &&
    !coverBackground!.includes('free-background') &&
    !coverBackground!.includes('default') &&
    !coverBackground!.includes('white_arch_columns') &&
    !coverBackground!.includes('image_6e49a03a.png');

  const activeCoverBg = isAnniversary
    ? (coverBackground && !coverBackground.includes('unsplash.com') && !coverBackground.includes('free-background') && !coverBackground.includes('default') ? coverBackground : khmerAnnivSilkBg)
    : isHousewarming
    ? (hasExplicitCoverBg ? coverBackground! : khmerNatureBg)
    : isEngagement
    ? (hasExplicitCoverBg ? coverBackground! : '/assets/aistudio/videoframe_449_a8254996.png')
    : isWeddingStyle
    ? (coverBackground && !coverBackground.includes('free-background') && !coverBackground.includes('default') ? coverBackground : (isModernWedding ? 'https://focuz-staging-space.sgp1.cdn.digitaloceanspaces.com/plan-essential/template/free/template-1/free-background.jpg' : '/assets/template15/opening-background.webp'))
    : (coverBackground || khmerRoyalGoldWeddingCover);

  const headerImageInputRef = useRef<HTMLInputElement>(null);

  const handleHeaderImageClick = () => {
    if (isAdmin && onUpdateEnvelopeHeaderImage) {
      headerImageInputRef.current?.click();
    }
  };

  const handleHeaderImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0 && onUpdateEnvelopeHeaderImage) {
      try {
        const compressedBase64 = await compressImage(files[0]);
        onUpdateEnvelopeHeaderImage(compressedBase64);
      } catch (err) {
        console.error('Error uploading envelope header image:', err);
      }
    }
  };

  const handleResetHeaderImage = (e: MouseEvent) => {
    e.stopPropagation();
    if (onUpdateEnvelopeHeaderImage) {
      onUpdateEnvelopeHeaderImage('none');
    }
  };

  useEffect(() => {
    const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
    if (audio) {
      setIsPlayingMusic(!audio.paused);
      const handlePlay = () => setIsPlayingMusic(true);
      const handlePause = () => setIsPlayingMusic(false);
      audio.addEventListener('play', handlePlay);
      audio.addEventListener('pause', handlePause);
      return () => {
        audio.removeEventListener('play', handlePlay);
        audio.removeEventListener('pause', handlePause);
      };
    }
  }, [isOpen]);

  const toggleMusicPlay = () => {
    const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
    if (!audio) return;
    if (audio.paused) {
      audio.muted = false;
      audio.play().then(() => {
        setIsPlayingMusic(true);
      }).catch(err => {
        console.error('Audio play error:', err);
      });
    } else {
      audio.pause();
      setIsPlayingMusic(false);
    }
  };

  const effectiveOwnerId =
    (propOwnerId && propOwnerId.trim()) ||
    eventData?.ownerId ||
    extractScopeFromEventId(id || eventData?.id) ||
    resolveUserScope().scopeId;
  const effectiveEventId = normalizeGuestEventId(id || eventData?.id, effectiveOwnerId);

  useEffect(() => {
    setTempGuestName(guestName);
    const applyGuests = (list: GuestPreset[]) => {
      setSavedGuestsList(list);
      const match = list.find(g => g.name.toLowerCase() === (guestName || '').toLowerCase());
      setCurrentGuestInfo(match || null);
    };

    applyGuests(getSavedGuests(effectiveOwnerId, effectiveEventId, eventType));

    const handleGuestsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ ownerId?: string; eventId?: string; guests?: GuestPreset[] }>).detail;
      if (detail?.ownerId && detail.ownerId !== effectiveOwnerId) return;
      if (detail?.eventId && detail.eventId !== effectiveEventId) return;
      if (Array.isArray(detail?.guests)) {
        applyGuests(detail.guests);
        return;
      }
      fetchGuestsFromFirebase(effectiveOwnerId, effectiveEventId, eventType)
        .then((fresh) => {
          if (Array.isArray(fresh)) applyGuests(fresh);
        })
        .catch(() => {});
    };

    window.addEventListener('wedding:guests-updated', handleGuestsUpdated);

    if (!isOpen) {
      return () => {
        window.removeEventListener('wedding:guests-updated', handleGuestsUpdated);
      };
    }

    const unsubscribe = subscribeToGuests(
      (liveGuests) => {
        applyGuests(liveGuests);
      },
      effectiveOwnerId,
      effectiveEventId,
      eventType
    );
    return () => {
      unsubscribe();
      window.removeEventListener('wedding:guests-updated', handleGuestsUpdated);
    };
  }, [guestName, isOpen, effectiveOwnerId, effectiveEventId, eventType]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    } else {
      document.body.style.overflow = '';
    }
  }, [isOpen]);

  const triggerAutoPlayMusic = () => {
    try {
      const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
      if (audio) {
        audio.muted = false;
        audio.currentTime = audio.currentTime || 0;
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              setIsPlayingMusic(true);
            })
            .catch(err => {
              console.warn('Direct audio play error:', err);
            });
        }
      }
    } catch {
      // ignore
    }
  };

  const handleSelectFromDropbox = (selectedName: string) => {
    if (!selectedName) return;
    if (selectedName === '__ADD_NEW__') {
      if (onOpenAddGuestModal) {
        onOpenAddGuestModal();
      } else {
        setIsEditingGuest(true);
      }
      return;
    }

    if (onUpdateGuestName) {
      onUpdateGuestName(selectedName);
    }
    const match = savedGuestsList.find(g => g.name === selectedName);
    setCurrentGuestInfo(match || null);
    setTempGuestName(selectedName);
  };

  const handleOpenInvitation = () => {
    // Auto-play music when clicking open invitation button
    triggerAutoPlayMusic();
    setIsOpening(true);

    // Trigger golden celebratory confetti burst
    try {
      const count = 200;
      const defaults = {
        origin: { y: 0.7 },
        colors: ['#f5b80f', '#d97706', '#fbbf24', '#fef3c7', '#f43f5e', '#ffffff'],
      };

      const fire = (particleRatio: number, opts: confetti.Options) => {
        confetti({
          ...defaults,
          ...opts,
          particleCount: Math.floor(count * particleRatio),
        });
      };

      fire(0.25, { spread: 26, startVelocity: 55 });
      fire(0.2, { spread: 60 });
      fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
      fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });
      fire(0.1, { spread: 120, startVelocity: 45 });
    } catch {
      // ignore
    }

    setTimeout(() => {
      onOpen();
    }, 800);
  };

  const handleSaveGuestName = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = tempGuestName.trim();
    if (trimmed) {
      if (onUpdateGuestName) {
        onUpdateGuestName(trimmed);
      }
    }
    setIsEditingGuest(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="envelope-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05, filter: 'blur(8px)' }}
          transition={{ duration: 0.8, ease: 'easeInOut' }}
          className={`fixed inset-0 z-40 overflow-y-auto overflow-x-hidden scroll-smooth touch-auto ${
            isTraditionalWedding
              ? 'bg-[#e9e4dc]'
              : isHousewarming
              ? (theme === 'light'
                  ? 'bg-gradient-to-b from-[#edf3e8] via-[#f7f4e9] to-[#e1ebda]'
                  : 'bg-gradient-to-b from-[#04140e] via-[#09241b] to-[#030f0a]')
              : isEngagement
              ? (theme === 'light'
                  ? 'bg-gradient-to-b from-[#ebe4d8] via-[#f6f2ea] to-[#e1d9cb]'
                  : 'bg-gradient-to-b from-[#17120f] via-[#221b17] to-[#120e0b]')
              : isAnniversary
              ? (theme === 'light'
                  ? 'bg-gradient-to-b from-[#f9f3e3] via-[#fdf9ee] to-[#f1e5c8]'
                  : 'bg-gradient-to-b from-[#1a070d] via-[#2b0b15] to-[#120408]')
              : isBirthday
              ? (theme === 'light'
                  ? 'bg-gradient-to-b from-[#f4ede1] via-[#faf6ee] to-[#e8decb]'
                  : 'bg-gradient-to-b from-[#130e18] via-[#1c1524] to-[#0c0910]')
              : theme === 'light'
              ? 'bg-gradient-to-b from-white via-amber-50 to-white'
              : theme === 'gray'
              ? 'bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950'
              : 'bg-gradient-to-b from-black via-black to-black'
          }`}
        >
          {/* Subtle Background Image Wallpaper with Blur */}
          {!isBirthday && (
            <div
              className={`fixed inset-0 z-0 bg-cover bg-center ${theme === 'light' ? 'opacity-35' : 'opacity-45'} filter blur-[8px] pointer-events-none scale-110 transition-all duration-700`}
              style={{ backgroundImage: `url(${activeCoverBg})` }}
            />
          )}

          {/* Warm Candlelight & Stationery Desk Ambient Glow for Birthday Letter */}
          {isBirthday && (
            <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
              <div
                className={`absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-[120px] ${
                  theme === 'light'
                    ? 'bg-gradient-to-tr from-[#d4af37]/25 via-[#f3d078]/20 to-[#e11d48]/10'
                    : 'bg-gradient-to-tr from-[#d4af37]/22 via-[#9d174d]/18 to-[#fde047]/10'
                }`}
              />
              <div
                className={`absolute bottom-10 left-1/3 w-[380px] h-[380px] rounded-full blur-[100px] ${
                  theme === 'light' ? 'bg-[#c9972c]/18' : 'bg-[#b45309]/18'
                }`}
              />
            </div>
          )}

          {/* Subtle Golden Particles Background */}
          <div className={`fixed inset-0 z-0 ${isBirthday ? (theme === 'light' ? 'opacity-15' : 'opacity-25') : theme === 'light' ? 'opacity-10' : 'opacity-20'} pointer-events-none bg-[radial-gradient(#d4af37_1px,transparent_1px)] [background-size:28px_28px]`} />

          <div
            data-screen-rotation={screenRotation}
            data-viewport-orientation={isLandscapeViewport ? 'landscape' : 'portrait'}
            className={`min-h-[100dvh] w-full flex flex-col items-center ${
              isQuarterTurn
                ? 'justify-center'
                : isEngagement
                ? 'justify-start xl:justify-center'
                : isCompactLandscapePhone
                ? 'justify-start'
                : 'justify-start lg:justify-center'
            } relative z-10 transition-all duration-300 ${
              isCompactLandscapePhone
                ? 'pl-[max(env(safe-area-inset-left),0.75rem)] pr-[max(env(safe-area-inset-right),0.75rem)] pt-[max(calc(env(safe-area-inset-top)+60px),64px)] pb-[max(calc(env(safe-area-inset-bottom)+18px),20px)]'
                : `px-3 sm:px-6 md:px-8 lg:px-10 ${
                    isAdmin
                      ? 'pt-[max(calc(env(safe-area-inset-top)+8.5rem),138px)] sm:pt-[144px] md:pt-[104px] lg:pt-6 xl:pt-8'
                      : 'pt-[max(calc(env(safe-area-inset-top)+5.5rem),90px)] sm:pt-[96px] md:pt-12 lg:pt-6 xl:pt-8'
                  } pb-[max(calc(env(safe-area-inset-bottom)+1.25rem),22px)] sm:pb-8 lg:py-6 xl:py-8 ${
                    isHousewarming
                      ? theme === 'light'
                        ? 'bg-[radial-gradient(circle_at_50%_40%,rgba(232,191,84,0.16),transparent_65%)]'
                        : 'bg-[radial-gradient(circle_at_50%_40%,rgba(16,185,129,0.14),transparent_68%)]'
                      : isAnniversary
                      ? theme === 'light'
                        ? 'bg-[radial-gradient(circle_at_50%_40%,rgba(212,175,55,0.14),transparent_66%)]'
                        : 'bg-[radial-gradient(circle_at_50%_40%,rgba(153,27,51,0.16),transparent_68%)]'
                      : ''
                  }`
            }`}
          >
            {/* Screen Rotation Stage Wrapper */}
            <div
              className={`w-full ${
                isEngagement
                  ? 'max-w-[540px]'
                  : isModernWedding
                  ? 'max-w-[480px]'
                  : 'max-w-[400px] sm:max-w-[440px] md:max-w-[480px] lg:max-w-[500px] xl:max-w-[520px]'
              } flex items-center justify-center mx-auto my-auto transition-all duration-300`}
              style={rotationStageHeightPx ? { height: `${rotationStageHeightPx}px` } : undefined}
            >
              <motion.div
                animate={{
                  rotate: screenRotation,
                  scale: rotationFitScale,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 220,
                  damping: 26,
                }}
                style={{ transformOrigin: 'center center' }}
                className={`w-full ${
                  isEngagement
                    ? 'max-w-[540px]'
                    : isModernWedding
                    ? 'max-w-[480px]'
                    : isCompactLandscapePhone && !isQuarterTurn
                    ? 'max-w-[540px]'
                    : 'max-w-[400px] sm:max-w-[440px] md:max-w-[480px] lg:max-w-[500px] xl:max-w-[520px]'
                } flex items-center justify-center will-change-transform`}
              >
            {/* Envelope Card Container */}
            <motion.div
              ref={envelopeCardRef}
              initial={{ opacity: 0, y: 32, scale: 0.96 }}
              animate={
                isOpening
                  ? { scale: [1, 1.04, 0.94], y: -50, opacity: [1, 1, 0] }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={{
                duration: isOpening ? 0.75 : 0.8,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={
                isEngagement
                  ? {
                      width: '540px',
                      maxWidth: '100%',
                      aspectRatio: '4 / 5',
                      minHeight: 'min(800px, 148.15vw)',
                    }
                  : isModernWedding
                  ? {
                      width: '480px',
                      maxWidth: '100%',
                      height: '720px',
                      minHeight: '720px',
                    }
                  : undefined
              }
              className={`relative w-full ${
                isEngagement
                  ? 'max-w-[540px]'
                  : isModernWedding
                  ? 'max-w-[480px] h-[720px] min-h-[720px]'
                  : isCompactLandscapePhone && !isQuarterTurn
                  ? 'max-w-[540px]'
                  : 'max-w-[400px] sm:max-w-[440px] md:max-w-[480px] lg:max-w-[500px] xl:max-w-[520px]'
              } mx-auto my-auto rounded-[24px] sm:rounded-[32px] p-0.5 transition-shadow duration-500 ${
                isBirthday
                  ? (theme === 'light'
                      ? 'bg-gradient-to-b from-[#d4af37]/75 via-[#e5c158]/50 to-[#8a5a19]/75 shadow-[0_26px_65px_rgba(92,61,20,0.24),0_6px_20px_rgba(0,0,0,0.08)]'
                      : 'bg-gradient-to-b from-[#f3d078]/70 via-[#b48327]/55 to-[#581c34]/80 shadow-[0_28px_70px_rgba(0,0,0,0.85),0_0_40px_rgba(212,175,55,0.2)]')
                  : isHousewarming
                  ? (theme === 'light'
                      ? 'bg-gradient-to-b from-[#d4af37]/75 via-[#2e6f52]/55 to-[#8a5a10]/75 shadow-[0_24px_60px_rgba(16,59,42,0.22),0_0_32px_rgba(212,175,55,0.18)]'
                      : 'bg-gradient-to-b from-[#f4cb5c]/75 via-[#156045]/75 to-[#9a6d16]/80 shadow-[0_28px_70px_rgba(2,14,10,0.85),0_0_40px_rgba(244,203,92,0.18)]')
                  : isAnniversary
                  ? (theme === 'light'
                      ? 'bg-gradient-to-b from-[#d4af37]/75 via-[#946212]/55 to-[#731325]/70 shadow-[0_24px_60px_rgba(115,19,37,0.2),0_0_32px_rgba(212,175,55,0.2)]'
                      : 'bg-gradient-to-b from-[#f4cb5c]/75 via-[#7c1428]/75 to-[#9a6d16]/80 shadow-[0_28px_70px_rgba(16,4,8,0.88),0_0_40px_rgba(244,203,92,0.18)]')
                  : isWeddingStyle
                  ? (isModernWedding
                      ? 'bg-gradient-to-b from-[#fef9c3]/70 via-[#fde047]/50 to-[#d97706]/60 shadow-[0_20px_50px_rgba(30,58,138,0.2)]'
                      : 'bg-gradient-to-b from-[#e5dfd5] via-[#dcd5c9] to-[#bfb39f] shadow-[0_0_42px_rgba(91,76,54,0.18)]')
                  : isEngagement
                  ? (theme === 'light'
                      ? 'bg-gradient-to-b from-[#e8decd] via-[#cdb896] to-[#ad9060] shadow-[0_24px_60px_rgba(74,52,25,0.2),0_8px_24px_rgba(0,0,0,0.08)]'
                      : 'bg-gradient-to-b from-[#d8c39b]/65 via-[#9c7b47]/50 to-[#5e4727]/75 shadow-[0_28px_75px_rgba(0,0,0,0.8),0_0_36px_rgba(214,182,111,0.16)]')
                  : theme === 'light'
                  ? 'bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 shadow-[0_20px_60px_rgba(245,184,15,0.25),0_8px_25px_rgba(0,0,0,0.08)]'
                  : 'bg-gradient-to-b from-amber-300/80 via-amber-500/60 to-amber-900/80 shadow-[0_30px_80px_rgba(0,0,0,0.7),0_0_40px_rgba(245,184,15,0.2)]'
              }`}
            >
              {/* Modern Invitation Card Body */}
              <div
                style={
                  isEngagement
                    ? {
                        aspectRatio: '4 / 5',
                        minHeight: 'min(796px, calc(148.15vw - 4px))',
                      }
                    : isModernWedding
                    ? {
                        height: '100%',
                        minHeight: '716px',
                      }
                    : undefined
                }
                className={`relative rounded-[22px] sm:rounded-[30px] overflow-hidden ${
                  isEngagement || isModernWedding
                    ? 'w-full h-full'
                    : isCompactLandscapePhone && !isQuarterTurn
                    ? 'min-h-[420px] sm:min-h-[480px]'
                    : 'min-h-[480px] sm:min-h-[560px] md:min-h-[600px] lg:min-h-[min(650px,calc(100dvh-3.5rem))]'
                } flex flex-col justify-between items-center text-center border backdrop-blur-xl transition-all duration-300 ${
                  isBirthday
                    ? (theme === 'light'
                        ? 'p-0 border-[#c9972c]/50 shadow-[0_20px_50px_rgba(92,61,20,0.18)] bg-[#e9dcc4]'
                        : 'p-0 border-[#d4af37]/45 shadow-[0_22px_55px_rgba(0,0,0,0.85)] bg-[#1a1221]')
                    : isHousewarming
                    ? (theme === 'light'
                        ? 'p-0 border-[#c9972c]/50 shadow-[0_18px_45px_rgba(16,59,42,0.16)] bg-[#f8f5eb]'
                        : 'p-0 border-[#f4cb5c]/45 shadow-[0_20px_55px_rgba(2,14,10,0.8)] bg-[#071e16]')
                    : isEngagement
                    ? (theme === 'light'
                        ? 'py-5 sm:py-7 md:py-8 px-4 sm:px-7 md:px-9 border-[#bfa270]/60 shadow-[inset_0_1px_4px_rgba(255,255,255,0.85),0_18px_48px_rgba(74,52,25,0.18)] bg-[#f3efe8]'
                        : 'py-5 sm:py-7 md:py-8 px-4 sm:px-7 md:px-9 border-[#d6b66f]/45 shadow-[inset_0_1px_2px_rgba(255,235,190,0.14),0_24px_60px_rgba(0,0,0,0.8)] bg-[#1d1612]')
                    : isAnniversary
                    ? (theme === 'light'
                        ? 'p-0 border-[#c9972c]/55 shadow-[0_18px_45px_rgba(115,19,37,0.18)] bg-[#fcf7eb]'
                        : 'p-0 border-[#f4cb5c]/45 shadow-[0_20px_55px_rgba(16,4,8,0.85)] bg-[#1a070d]')
                    : isWeddingStyle
                    ? (isModernWedding
                        ? 'p-0 border-[#d4af37]/60 shadow-[0_15px_45px_rgba(30,58,138,0.18)] bg-[#fbfcf9]'
                        : 'p-0 border-[#ad8b55]/30 shadow-[0_0_42px_rgba(91,76,54,0.14)] bg-[#faf7f2]')
                    : theme === 'light'
                    ? 'py-5 sm:py-8 md:py-9 px-3.5 sm:px-7 md:px-9 border-amber-300/70 shadow-[inset_0_1px_3px_rgba(255,255,255,0.8),0_10px_35px_rgba(245,184,15,0.2)]'
                    : 'py-5 sm:py-8 md:py-9 px-3.5 sm:px-7 md:px-9 border-amber-400/40 shadow-[inset_0_1px_2px_rgba(255,255,255,0.2),0_15px_45px_rgba(0,0,0,0.5)]'
                }`}
              >
                {/* Crisp Cover Background Layer Inside Envelope Card */}
                {!isWeddingStyle && !isBirthday && !isHousewarming && !isAnniversary && (
                  <div
                    className={`absolute inset-0 bg-cover bg-center pointer-events-none transition-all duration-700 ${
                      isEngagement && theme === 'dark' ? 'opacity-45' : 'opacity-100'
                    }`}
                    style={{ backgroundImage: `url(${activeCoverBg})` }}
                  />
                )}

                {isModernWedding && (
                  <>
                    {/* Golden Border Overlays (Matching Screenshot 1) */}
                    <div className="absolute inset-3 border-[1.5px] border-[#d4af37]/50 rounded-[22px] pointer-events-none z-10" />
                    <div className="absolute inset-4 border border-[#d4af37]/30 rounded-[20px] pointer-events-none z-10" />

                    {/* Corner Flourishes */}
                    <div className="absolute top-4 left-4 w-10 h-10 text-[#d4af37]/80 pointer-events-none z-10">
                      <KhmerCornerKbach position="top-left" className="w-full h-full" />
                    </div>
                    <div className="absolute top-4 right-4 w-10 h-10 text-[#d4af37]/80 pointer-events-none z-10">
                      <KhmerCornerKbach position="top-right" className="w-full h-full" />
                    </div>
                    <div className="absolute bottom-4 left-4 w-10 h-10 text-[#d4af37]/80 pointer-events-none z-10">
                      <KhmerCornerKbach position="bottom-left" className="w-full h-full" />
                    </div>
                    <div className="absolute bottom-4 right-4 w-10 h-10 text-[#d4af37]/80 pointer-events-none z-10">
                      <KhmerCornerKbach position="bottom-right" className="w-full h-full" />
                    </div>

                    {/* Floating Peonies with Gold Outlines on Left, Right and Top */}
                    <div className="absolute bottom-0 right-0 w-44 sm:w-56 h-44 sm:h-56 opacity-85 pointer-events-none z-10 select-none">
                      <img src="https://focuz-staging-space.sgp1.cdn.digitaloceanspaces.com/plan-essential/template/free/template-1/contents/peony-bottom-right.png" className="w-full h-full object-contain" alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    </div>
                    <div className="absolute bottom-12 left-0 w-36 sm:w-48 h-36 sm:h-48 opacity-80 pointer-events-none z-10 select-none">
                      <img src="https://focuz-staging-space.sgp1.cdn.digitaloceanspaces.com/plan-essential/template/free/template-1/contents/peony-bottom-left.png" className="w-full h-full object-contain" alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    </div>
                    <div className="absolute top-16 right-0 w-36 sm:w-44 h-36 sm:h-44 opacity-75 pointer-events-none z-10 select-none">
                      <img src="https://focuz-staging-space.sgp1.cdn.digitaloceanspaces.com/plan-essential/template/free/template-1/contents/peony-top-right.png" className="w-full h-full object-contain" alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    </div>
                  </>
                )}

                {isAnniversary ? (
                  <KhmerStoryAnniversaryCover
                    eventData={eventData}
                    groom={groom}
                    bride={bride}
                    groomEn={groomEn}
                    brideEn={brideEn}
                    singlePerson={singlePerson}
                    subtitleKh={subtitleKh}
                    subtitleEn={subtitleEn}
                    titleShape={titleTextShape}
                    anniversaryMilestone={anniversaryMilestone}
                    anniversaryMilestoneEn={anniversaryMilestoneEn}
                    storyStartYear={storyStartYear}
                    storyMessageKh={invitationMessageKh}
                    storyMessageEn={invitationMessageEn}
                    ribbonLabel={ribbonLabel}
                    guestName={guestName}
                    language={language}
                    theme={theme}
                    isOpening={isOpening}
                    isAdmin={Boolean(isAdmin && allowQuickEdit)}
                    savedGuestsList={savedGuestsList}
                    eventDate={eventDate}
                    eventTime={eventTime}
                    eventLocation={eventLocation}
                    eventLocationEn={eventLocationEn}
                    mapUrl={mapUrl}
                    coverBackground={coverBackground}
                    eventImage={resolvedPortraitCandidate}
                    envelopeHeaderImage={envelopeHeaderImage}
                    coverEnNameColor={coverEnNameColor}
                    coverEnFontFamily={coverEnFontFamily}
                    guestNameFontFamily={resolvedGuestFontFamily}
                    guestNameFontSize={guestNameFontSize}
                    activeEnvelopeColor={activeEnvelopeColor}
                    isPlayingMusic={isPlayingMusic}
                    onToggleMusic={toggleMusicPlay}
                    onRestartMusic={() => {
                      const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
                      if (audio) {
                        audio.currentTime = 0;
                        audio.play().catch(() => {});
                        setIsPlayingMusic(true);
                      }
                    }}
                    onToggleLanguage={onToggleLanguage}
                    onOpenDesignTab={onOpenDesignTab}
                    onSaveAnniversaryInfo={onSaveAnniversaryInfo}
                    allowQuickEdit={allowQuickEdit}
                    onRequireAdminAuth={onRequireAdminAuth}
                    onSelectFromDropbox={handleSelectFromDropbox}
                    onOpenAddGuestModal={onOpenAddGuestModal}
                    onUpdateGuestName={onUpdateGuestName}
                    onOpenInvitation={handleOpenInvitation}
                  />
                ) : isWeddingStyle ? (
                  isModernWedding ? (
                    <div className="relative z-20 w-full h-full flex flex-col justify-between items-center">
                      {/* Top Right Floating Controls: Language, Quick Design Editor & Audio */}
                      <div className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5">
                        {onToggleLanguage && (
                          <button
                            type="button"
                            onClick={onToggleLanguage}
                            className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white text-[11px] font-khmer font-bold flex items-center gap-1 shadow-sm backdrop-blur-sm border cursor-pointer text-amber-900 border-amber-300"
                            title={language === 'kh' ? 'ប្តូរទៅអង់គ្លេស / Switch to English' : 'Switch to Khmer / ប្តូរទៅខ្មែរ'}
                          >
                            <Globe className="w-3 h-3" />
                            <span>{language === 'kh' ? 'ខ្មែរ | EN' : 'EN | ខ្មែរ'}</span>
                          </button>
                        )}
                        {isAdmin && onOpenDesignTab && (
                          <button
                            type="button"
                            onClick={onOpenDesignTab}
                            className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white text-[11px] font-khmer font-bold flex items-center gap-1 shadow-sm backdrop-blur-sm border cursor-pointer text-amber-900 border-amber-300"
                            title={language === 'kh' ? 'កែពណ៌សំបុត្រក្នុង "ការរចនា"' : 'Edit Color in "Design" Tab'}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white shadow-xs shrink-0"
                              style={{ backgroundColor: activeEnvelopeColor || '#f59e0b' }}
                            />
                            <span>{language === 'kh' ? 'កែ' : 'Edit'}</span>
                          </button>
                        )}
                        <div className={`${isAdmin ? 'flex' : 'hidden sm:flex'} items-center gap-1.5`}>
                          <button
                            type="button"
                            onClick={() => {
                              const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
                              if (audio) {
                                audio.currentTime = 0;
                                audio.play().catch(() => {});
                                setIsPlayingMusic(true);
                              }
                            }}
                            className="w-7 h-7 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-sm backdrop-blur-sm border cursor-pointer text-amber-900 border-amber-300"
                            title="Replay / Restart Music"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={toggleMusicPlay}
                            className="w-7 h-7 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-md backdrop-blur-sm border cursor-pointer text-amber-900 border-amber-300"
                            title={isPlayingMusic ? 'Mute' : 'Play'}
                          >
                            {isPlayingMusic ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <KhmerRoyalModernWeddingCover
                        groom={groom}
                        bride={bride}
                        groomEn={groomEn}
                        brideEn={brideEn}
                        singlePerson={singlePerson}
                        subtitleKh={subtitleKh}
                        guestName={guestName && guestName !== 'Your Name' ? guestName : (language === 'kh' ? 'លោក រ៉ូហ្សា\nនិងភរិយាព្រមទាំងបុត្រ' : 'Honored Guest')}
                        guestNameFontFamily={resolvedGuestFontFamily}
                        guestNameColor={guestNameColor}
                        guestNameFontSize={guestNameFontSize}
                        titleShape={titleTextShape}
                        language={language}
                        coverMonogramGroom={coverMonogramGroom}
                        coverMonogramBride={coverMonogramBride}
                        coverMonogramLang={coverMonogramLang}
                        coverMonogramFontFamily={resolvedMonogramFontFamily}
                        coverMonogramFontFamilyEn={coverMonogramFontFamilyEn}
                        coverMonogramColor={coverMonogramColor}
                        coverMonogramFontSize={coverMonogramFontSize}
                        coverBackground={coverBackground}
                        onOpenInvitation={handleOpenInvitation}
                        isOpening={isOpening}
                        isAdmin={Boolean(isAdmin && allowQuickEdit)}
                        savedGuestsList={savedGuestsList}
                        onSelectFromDropbox={handleSelectFromDropbox}
                        onOpenAddGuestModal={onOpenAddGuestModal}
                        onUpdateGuestName={onUpdateGuestName}
                      />
                    </div>
                  ) : (
                    <div className="relative z-20 w-full h-full flex flex-col justify-between items-center">
                      {/* Top Right Floating Controls: Language, Quick Design Editor & Audio */}
                      <div className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5">
                        {onToggleLanguage && (
                          <button
                            type="button"
                            onClick={onToggleLanguage}
                            className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white text-[11px] font-khmer font-bold flex items-center gap-1 shadow-sm backdrop-blur-sm border cursor-pointer text-[#ad8b55] border-[#ad8b55]/40"
                            title={language === 'kh' ? 'ប្តូរទៅអង់គ្លេស / Switch to English' : 'Switch to Khmer / ប្តូរទៅខ្មែរ'}
                          >
                            <Globe className="w-3 h-3" />
                            <span>{language === 'kh' ? 'ខ្មែរ | EN' : 'EN | ខ្មែរ'}</span>
                          </button>
                        )}
                        {isAdmin && onOpenDesignTab && (
                          <button
                            type="button"
                            onClick={onOpenDesignTab}
                            className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white text-[11px] font-khmer font-bold flex items-center gap-1 shadow-sm backdrop-blur-sm border cursor-pointer text-[#ad8b55] border-[#ad8b55]/40"
                            title={language === 'kh' ? 'កែពណ៌សំបុត្រក្នុង "ការរចនា"' : 'Edit Color in "Design" Tab'}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white shadow-xs shrink-0"
                              style={{ backgroundColor: activeEnvelopeColor || '#ad8b55' }}
                            />
                            <span>{language === 'kh' ? 'កែ' : 'Edit'}</span>
                          </button>
                        )}
                        <div className={`${isAdmin ? 'flex' : 'hidden sm:flex'} items-center gap-1.5`}>
                          <button
                            type="button"
                            onClick={() => {
                              const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
                              if (audio) {
                                audio.currentTime = 0;
                                audio.play().catch(() => {});
                                setIsPlayingMusic(true);
                              }
                            }}
                            className="w-7 h-7 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-sm backdrop-blur-sm border cursor-pointer text-[#ad8b55] border-[#ad8b55]/40"
                            title="Replay / Restart Music"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={toggleMusicPlay}
                            className="w-7 h-7 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-md backdrop-blur-sm border cursor-pointer text-[#ad8b55] border-[#ad8b55]/40"
                            title={isPlayingMusic ? 'Mute' : 'Play'}
                          >
                            {isPlayingMusic ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <TheapKhmerTemplate15Cover
                        groom={groom}
                        bride={bride}
                        groomEn={groomEn}
                        brideEn={brideEn}
                        singlePerson={singlePerson}
                        subtitleKh={subtitleKh}
                        subtitleEn={subtitleEn}
                        titleShape={titleTextShape}
                        coverMonogramGroom={coverMonogramGroom}
                        coverMonogramBride={coverMonogramBride}
                        coverMonogramLang={coverMonogramLang}
                        coverMonogramFontFamily={resolvedMonogramFontFamily}
                        coverMonogramFontFamilyEn={coverMonogramFontFamilyEn}
                        coverMonogramColor={coverMonogramColor}
                        coverMonogramFontSize={coverMonogramFontSize}
                        guestName={guestName && guestName !== 'Your Name' ? guestName : (language === 'kh' ? 'លោក វ៉ាន់ សុខា' : 'Honored Guest')}
                        language={language}
                        onOpenInvitation={handleOpenInvitation}
                        isOpening={isOpening}
                        isAdmin={Boolean(isAdmin && allowQuickEdit)}
                        savedGuestsList={savedGuestsList}
                        onSelectFromDropbox={handleSelectFromDropbox}
                        onOpenAddGuestModal={onOpenAddGuestModal}
                        onUpdateGuestName={onUpdateGuestName}
                        guestNameFontFamily={resolvedGuestFontFamily}
                        guestNameColor={guestNameColor}
                        guestNameFontSize={guestNameFontSize}
                        coverBackground={coverBackground}
                      />
                    </div>
                  )
                ) : isBirthday ? (
                  /* Open Envelope & Rising Message Letter Birthday Party Invitation */
                  <div
                    className={`relative z-10 w-full mx-auto my-auto self-center h-full min-h-[560px] sm:min-h-[620px] md:min-h-[660px] flex flex-col justify-between items-center text-center px-2.5 sm:px-5 pt-2.5 sm:pt-3.5 pb-3 sm:pb-4 overflow-hidden rounded-[22px] sm:rounded-[28px] select-none transition-colors duration-300 ${
                      theme === 'light'
                        ? 'bg-gradient-to-b from-[#e5d5b7] via-[#dcc7a1] to-[#cbb183] text-[#2b1d0e]'
                        : 'bg-gradient-to-b from-[#231729] via-[#1b1120] to-[#120b16] text-[#fdf8ee]'
                    }`}
                    style={{ perspective: '1200px' }}
                  >
                    {hasExplicitCoverBg && !coverBackground!.includes('photo-1513151233558') && (
                      <img
                        src={coverBackground}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 z-0 w-full h-full object-cover opacity-25"
                      />
                    )}

                    {/* Envelope Interior Gold-Foil Geometric Liner Wall */}
                    <div
                      className={`pointer-events-none absolute inset-x-2 top-2 bottom-10 rounded-[20px] border z-0 overflow-hidden ${
                        theme === 'light'
                          ? 'bg-[#d8c39e] border-[#b68d40]/45 shadow-inner'
                          : 'bg-[#170e1c] border-[#d4af37]/30 shadow-inner'
                      }`}
                    >
                      <div
                        className="absolute inset-0 opacity-25"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle at 50% 20%, rgba(212,175,55,0.45), transparent 65%), repeating-linear-gradient(45deg, rgba(212,175,55,0.16) 0px, rgba(212,175,55,0.16) 1px, transparent 1px, transparent 14px), repeating-linear-gradient(-45deg, rgba(212,175,55,0.16) 0px, rgba(212,175,55,0.16) 1px, transparent 1px, transparent 14px)',
                        }}
                      />
                    </div>

                    {/* 3D Animated Top Open Envelope Flap */}
                    <motion.div
                      initial={{ rotateX: 0, opacity: 0.9 }}
                      animate={
                        isOpening
                          ? { rotateX: -178, y: -12, opacity: 0.45 }
                          : isWaxFlapOpen
                          ? { rotateX: -25, y: 0, opacity: 0.95 }
                          : { rotateX: -162, y: 0, opacity: 1 }
                      }
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: 'top center', transformStyle: 'preserve-3d' }}
                      className="pointer-events-none absolute top-0 inset-x-1 h-32 sm:h-36 z-[2]"
                    >
                      <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="w-full h-full drop-shadow-[0_8px_18px_rgba(0,0,0,0.22)]">
                        <defs>
                          <linearGradient id="bdayEnvelopeFlapGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor={theme === 'light' ? '#cfb78e' : '#331f3b'} />
                            <stop offset="100%" stopColor={theme === 'light' ? '#b89762' : '#1f1226'} />
                          </linearGradient>
                        </defs>
                        <polygon
                          points="0,0 400,0 200,132"
                          fill="url(#bdayEnvelopeFlapGrad)"
                          stroke="#d4af37"
                          strokeWidth="1.8"
                          strokeOpacity="0.65"
                        />
                        <polygon
                          points="14,4 386,4 200,122"
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="1"
                          strokeDasharray="4 3"
                          strokeOpacity="0.45"
                        />
                      </svg>
                    </motion.div>

                    {/* Top Utility Controls Bar: Language + Design + Surprise Gift + Letter Fold Preview + Music */}
                    <div className="relative z-30 w-full flex items-center justify-between px-1.5 pt-0.5 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        {onToggleLanguage && (
                          <button
                            type="button"
                            onClick={onToggleLanguage}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-khmer font-bold flex items-center gap-1 shadow-xs backdrop-blur-md border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                              theme === 'light'
                                ? 'bg-[#fffdf9]/90 hover:bg-white border-[#b68d40]/50 text-[#5c3d14]'
                                : 'bg-[#25182e]/90 hover:bg-[#31203d] border-[#d4af37]/45 text-[#f7e2ab]'
                            }`}
                            title={language === 'kh' ? 'ប្តូរទៅអង់គ្លេស / Switch to English' : 'Switch to Khmer / ប្តូរទៅខ្មែរ'}
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>{language === 'kh' ? 'ខ្មែរ | EN' : 'EN | ខ្មែរ'}</span>
                          </button>
                        )}
                        {isAdmin && onOpenDesignTab && (
                          <button
                            type="button"
                            onClick={onOpenDesignTab}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-khmer font-bold flex items-center gap-1 shadow-xs backdrop-blur-md border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                              theme === 'light'
                                ? 'bg-[#fffdf9]/90 hover:bg-white border-[#b68d40]/50 text-[#5c3d14]'
                                : 'bg-[#25182e]/90 hover:bg-[#31203d] border-[#d4af37]/45 text-[#f7e2ab]'
                            }`}
                            title={language === 'kh' ? 'កែរចនា' : 'Design'}
                          >
                            <Palette className="w-3.5 h-3.5 text-[#c9972c]" />
                            <span>{language === 'kh' ? 'កែរចនា' : 'Design'}</span>
                          </button>
                        )}
                        {/* Surprise Gift Button */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={handleGiftClick}
                            title="Click for birthday surprise!"
                            className={`group flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-all duration-200 shadow-xs hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-md whitespace-nowrap shrink-0 ${
                              theme === 'light'
                                ? 'bg-[#fffdf9]/90 border-[#b68d40]/55 text-[#7a4b12] hover:bg-white'
                                : 'bg-[#25182e]/90 border-[#d4af37]/50 text-[#fde047] hover:bg-[#31203d]'
                            }`}
                          >
                            <Gift className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
                            <span className="text-[11px] font-bold tracking-wide">
                              {language === 'kh' ? 'កាដូ' : 'Gift'}
                            </span>
                          </button>

                          <AnimatePresence>
                            {isGiftSurpriseOpen && (
                              <motion.div
                                initial={{ opacity: 0, y: -10, scale: 0.92 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -8, scale: 0.92 }}
                                className="absolute top-9 left-0 z-40 w-56 p-2.5 rounded-xl bg-gradient-to-b from-[#2b1a10] to-[#1a0f09] text-[#fdf8ee] text-xs font-semibold shadow-xl border border-[#d4af37]/70 text-center"
                              >
                                <div className="flex items-center justify-center gap-1 text-[#fde047] mb-1 font-bold">
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>{language === 'kh' ? 'រីករាយថ្ងៃខួបកំណើត!' : 'Happy Birthday!'}</span>
                                </div>
                                <p className="text-[11px] text-[#f5e6c8] leading-snug">
                                  {language === 'kh'
                                    ? 'សូមជូនពរសុខភាពល្អ សុភមង្គល និងជោគជ័យគ្រប់ភារកិច្ច!'
                                    : 'Wishing you abundant joy, good health, and wonderful success!'}
                                </p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIsWaxFlapOpen((prev) => !prev)}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-khmer font-semibold flex items-center gap-1 shadow-xs backdrop-blur-md border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                            theme === 'light'
                              ? 'bg-[#fffdf9]/90 hover:bg-white border-[#b68d40]/50 text-[#5c3d14]'
                              : 'bg-[#25182e]/90 hover:bg-[#31203d] border-[#d4af37]/45 text-[#f7e2ab]'
                          }`}
                          title={language === 'kh' ? 'បត់ ឬ បើកសំបុត្រ' : 'Fold / Unfold Letter'}
                        >
                          <MailOpen className="w-3.5 h-3.5 text-[#c9972c]" />
                          <span>
                            {isWaxFlapOpen
                              ? (language === 'kh' ? 'លាតសំបុត្រ' : 'Unfold')
                              : (language === 'kh' ? 'បត់សំបុត្រ' : 'Fold')}
                          </span>
                        </button>

                        <div className={`${isAdmin ? 'flex' : 'hidden sm:flex'} items-center gap-1`}>
                          <button
                            type="button"
                            onClick={() => {
                              const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
                              if (audio) {
                                audio.currentTime = 0;
                                audio.play().catch(() => {});
                                setIsPlayingMusic(true);
                              }
                            }}
                            className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs backdrop-blur-md border cursor-pointer ${
                              theme === 'light'
                                ? 'bg-[#fffdf9]/90 hover:bg-white border-[#b68d40]/50 text-[#5c3d14]'
                                : 'bg-[#25182e]/90 hover:bg-[#31203d] border-[#d4af37]/45 text-[#f7e2ab]'
                            }`}
                            title="Replay Music"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={toggleMusicPlay}
                            title={isPlayingMusic ? 'Pause Music' : 'Play Music'}
                            className={`w-7 h-7 rounded-full border transition-all duration-200 cursor-pointer backdrop-blur-md flex items-center justify-center ${
                              isPlayingMusic
                                ? 'bg-[#d4af37]/25 border-[#d4af37] text-[#b45309] dark:text-[#fde047]'
                                : theme === 'light'
                                ? 'bg-[#fffdf9]/90 border-[#b68d40]/50 text-[#5c3d14]'
                                : 'bg-[#25182e]/90 border-[#d4af37]/45 text-[#f7e2ab]'
                            }`}
                          >
                            {isPlayingMusic ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Rising & Unfolding Message Letter Sheet */}
                    <motion.div
                      initial={{ y: 64, scale: 0.93, rotateX: -14, opacity: 0 }}
                      animate={
                        isOpening
                          ? { y: -128, scale: 1.04, rotateX: 4, opacity: [1, 1, 0] }
                          : isWaxFlapOpen
                          ? { y: 26, scale: 0.95, rotateX: -10, opacity: 0.94 }
                          : { y: 0, scale: 1, rotateX: 0, opacity: 1 }
                      }
                      transition={{
                        duration: isOpening ? 0.78 : 0.85,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      style={{ transformOrigin: 'bottom center' }}
                      className={`relative z-10 w-[96%] mx-auto flex-1 flex flex-col justify-between items-center rounded-t-[18px] rounded-b-[14px] px-3.5 sm:px-6 pt-3.5 sm:pt-4 pb-12 sm:pb-14 border shadow-[0_14px_38px_rgba(0,0,0,0.28)] transition-colors duration-300 ${
                        theme === 'light'
                          ? 'bg-gradient-to-b from-[#fffdf9] via-[#fbf7ee] to-[#f4ecdc] border-[#c9972c]/55 text-[#2c1d11]'
                          : 'bg-gradient-to-b from-[#261c2e] via-[#1f1626] to-[#18111e] border-[#d4af37]/45 text-[#fbf5e8]'
                      }`}
                    >
                      {/* Inner Stationery Gold Foil Hairline Frame */}
                      <div
                        className={`pointer-events-none absolute inset-2 rounded-[13px] border ${
                          theme === 'light' ? 'border-[#c9972c]/35' : 'border-[#d4af37]/30'
                        }`}
                      />
                      {/* Horizontal Letter Fold Crease Line */}
                      <div
                        className={`pointer-events-none absolute inset-x-3 top-[48%] border-t border-dashed ${
                          theme === 'light' ? 'border-[#b68d40]/25' : 'border-[#d4af37]/20'
                        }`}
                      />

                      {/* Corner Khmer Royal Filigrees on the Letter Paper */}
                      <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 opacity-80">
                        <KhmerCornerKbach position="top-left" className="w-7 h-7 sm:w-8 sm:h-8" color={theme === 'light' ? '#9e7228' : '#e6c678'} />
                      </div>
                      <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 opacity-80">
                        <KhmerCornerKbach position="top-right" className="w-7 h-7 sm:w-8 sm:h-8" color={theme === 'light' ? '#9e7228' : '#e6c678'} />
                      </div>

                      {/* Letterhead Row: Postmark Dispatch Kicker & Edition Stamp */}
                      <div
                        className={`relative z-10 w-full flex items-center justify-between px-3 pb-1.5 border-b text-[10px] tracking-[0.18em] uppercase font-semibold ${
                          theme === 'light'
                            ? 'border-[#c9972c]/30 text-[#8a5d1c]'
                            : 'border-[#d4af37]/25 text-[#e6c678]'
                        }`}
                      >
                        <span>{language === 'kh' ? 'សំបុត្រអញ្ជើញពិសេស' : 'PERSONAL LETTER'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {(anniversaryMilestone?.trim() || anniversaryMilestoneEn?.trim())
                            ? (language === 'kh'
                                ? (anniversaryMilestone?.trim() || anniversaryMilestoneEn?.trim())
                                : (anniversaryMilestoneEn?.trim() || anniversaryMilestone?.trim()))
                            : (language === 'kh' ? 'ពិធីខួបកំណើត' : 'BIRTHDAY DISPATCH')}
                        </span>
                      </div>

                      {/* Letter Salutation & Guest Database Dropbox (Addressee Header) */}
                      <div className="relative z-20 w-full max-w-[310px] sm:max-w-[340px] flex flex-col items-center mt-1.5">
                        {isAdmin && allowQuickEdit && savedGuestsList.length > 0 && (
                          <div className="w-full mb-1.5">
                            <select
                              id="guest-database-dropbox-select"
                              value={savedGuestsList.some((g) => g.name === guestName) ? guestName : ''}
                              onChange={(e) => handleSelectFromDropbox(e.target.value)}
                              className={`w-full px-3 py-1 rounded-lg font-khmer text-xs border shadow-xs focus:outline-none cursor-pointer ${
                                theme === 'light'
                                  ? 'bg-[#fbf6ec] text-[#3d2710] border-[#b68d40]/50'
                                  : 'bg-[#1a1221] text-[#f7e2ab] border-[#d4af37]/45'
                              }`}
                            >
                              <option value="" disabled>
                                {language === 'kh' ? '▼ ជ្រើសរើសឈ្មោះភ្ញៀវពីបញ្ជី (Drop box)...' : '▼ Select Guest from Database (Drop box)...'}
                              </option>
                              {savedGuestsList.map((g, idx) => (
                                <option key={g.id ? `${g.id}-${idx}` : `db-guest-${idx}`} value={g.name}>
                                  {g.name} {g.categoryLabelKh ? `(${language === 'kh' ? g.categoryLabelKh : (g.categoryLabelEn || g.categoryLabelKh)})` : ''}
                                </option>
                              ))}
                              {isAdmin && (
                                <option value="__ADD_NEW__" className="font-bold">
                                  + {language === 'kh' ? 'បន្ថែមភ្ញៀវថ្មី / Add Guest...' : '+ Add New Guest...'}
                                </option>
                              )}
                            </select>
                          </div>
                        )}

                        <div
                          className={`w-full px-3 py-1.5 rounded-xl border flex flex-col items-center ${
                            theme === 'light'
                              ? 'bg-[#f8f1e2]/90 border-[#c9972c]/40'
                              : 'bg-[#1a1221]/80 border-[#d4af37]/35'
                          }`}
                        >
                          <span
                            className={`text-[10px] font-bold tracking-[0.14em] uppercase ${
                              theme === 'light' ? 'text-[#8a5d1c]' : 'text-[#e6c678]'
                            }`}
                          >
                            {ribbonLabel || (language === 'kh' ? 'សូមគោរពអញ្ជើញ' : 'Dear Honored Guest')}
                          </span>
                          <span
                            className="font-bold tracking-wide truncate max-w-[250px] sm:max-w-[280px] mt-0.5 text-center border-b border-dotted border-[#c9972c]/50 pb-0.5 px-2"
                            style={{
                              fontFamily: resolvedGuestFontFamily || "'Moul', serif",
                              fontSize: guestNameFontSize ? `${guestNameFontSize}px` : '14px',
                              lineHeight: '24px',
                              color: guestNameColor || (theme === 'light' ? '#5c2d0c' : '#fde047'),
                            }}
                          >
                            {guestName && guestName !== 'Your Name'
                              ? guestName
                              : language === 'kh'
                              ? 'ភ្ញៀវកិត្តិយស'
                              : 'Honored Guest'}
                          </span>
                        </div>
                      </div>

                      {/* Letter Main Birthday Headline */}
                      <div className="relative z-10 flex flex-col items-center justify-center mt-1.5 px-2 w-full">
                        <ShapedTitleText
                          text={
                            language === 'kh'
                              ? subtitleKh || 'រីករាយពិធីខួបកំណើត'
                              : subtitleEn || 'HAPPY BIRTHDAY PARTY'
                          }
                          shape={titleTextShape}
                          color={theme === 'light' ? '#7c2d12' : '#fde047'}
                          fontFamily="'Moul', serif"
                          className="tracking-wide font-bold font-moul"
                        />
                      </div>

                      {/* Celebrant Postage Portrait Cameo & Name Side-by-Side / Centered Stationery Block */}
                      <div className="relative z-10 flex items-center justify-center gap-3.5 my-1.5 px-2 w-full max-w-[340px]">
                        {/* Postage-Framed Portrait / Cake Cameo */}
                        <div
                          className={`relative group p-1 rounded-xl border shadow-sm shrink-0 -rotate-2 transition-transform duration-300 hover:rotate-0 ${
                            theme === 'light'
                              ? 'bg-white border-[#c9972c]/60'
                              : 'bg-[#2a1e33] border-[#d4af37]/55'
                          }`}
                        >
                          {(() => {
                            const hasBirthdayPortrait =
                              Boolean(resolvedPortraitCandidate) &&
                              !resolvedPortraitCandidate.includes('free-background') &&
                              !resolvedPortraitCandidate.includes('default');
                            return (
                              <img
                                src={hasBirthdayPortrait ? resolvedPortraitCandidate : '/assets/images/real_birthday_cake.jpg'}
                                alt={hasBirthdayPortrait ? (singlePerson ? groom : `${groom} Portrait`) : 'Birthday Celebration Cake'}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const target = e.currentTarget;
                                  if (!target.src.includes('real_birthday_cake')) {
                                    target.src = '/assets/images/real_birthday_cake.jpg';
                                  } else {
                                    target.onerror = null;
                                    target.style.display = 'none';
                                  }
                                }}
                                className="w-18 h-18 sm:w-20 sm:h-20 object-cover rounded-lg"
                              />
                            );
                          })()}
                          <div className="absolute -bottom-1.5 -right-1.5 bg-[#991b1b] text-[#fde047] rounded-full p-1 shadow-sm border border-[#fde047]/70">
                            <Cake className="w-3 h-3" />
                          </div>
                        </div>

                        {/* Celebrant Khmer & English Signature */}
                        <div className="flex flex-col items-start text-left min-w-0">
                          <span
                            className={`text-[10px] uppercase tracking-[0.18em] font-semibold ${
                              theme === 'light' ? 'text-[#8a5d1c]' : 'text-[#d4af37]'
                            }`}
                          >
                            {language === 'kh' ? 'ម្ចាស់ពិធីខួបកំណើត' : 'CELEBRATING'}
                          </span>
                          {(singlePerson ? groom : (groom || bride)) && (
                            <span
                              className={`font-bold tracking-wide truncate max-w-[180px] sm:max-w-[200px] ${
                                theme === 'light' ? 'text-[#2b1d0e]' : 'text-[#fff7e6]'
                              }`}
                              style={{
                                fontFamily: 'Moul',
                                fontSize: '20px',
                                lineHeight: '50px',
                              }}
                            >
                              {singlePerson ? groom : (groom || bride)}
                            </span>
                          )}
                          <h2
                            className={`font-bold tracking-wider truncate max-w-[180px] sm:max-w-[200px] ${
                              theme === 'light' ? 'text-[#9a3412]' : 'text-[#fde047]'
                            }`}
                            style={{
                              fontFamily: "'Playfair Display', 'Cormorant Garamond', Georgia, serif",
                              fontSize: 'clamp(1.15rem, 4.6vw, 1.4rem)',
                              lineHeight: '1.25',
                            }}
                          >
                            {(singlePerson ? (groomEn || groom) : (groomEn || groom)) || 'SAMARA'}
                          </h2>
                        </div>
                      </div>

                      {/* Handwritten / Editorial Letter Message Paragraph on Ruled Paper Lines */}
                      <p
                        className={`relative z-10 max-w-[310px] sm:max-w-[340px] mx-auto px-2 py-1 text-[11.5px] sm:text-xs leading-relaxed italic border-t border-b ${
                          theme === 'light'
                            ? 'text-[#4a3520] border-[#c9972c]/25'
                            : 'text-[#e5d5b5] border-[#d4af37]/20'
                        }`}
                        style={{
                          fontFamily:
                            language === 'kh'
                              ? "'Kantumruy Pro', 'Noto Serif Khmer', serif"
                              : "'Cormorant Garamond', 'Lora', Georgia, serif",
                        }}
                      >
                        {language === 'kh'
                          ? (invitationMessageKh?.trim() ||
                              'ដោយក្តីសោមនស្សរីករាយ សូមគោរពអញ្ជើញចូលរួមអបអរសាទរពិធីខួបកំណើត និងពិសាអាហារសាមគ្គីប្រកបដោយភាពកក់ក្តៅ។')
                          : (invitationMessageEn?.trim() ||
                              'With joyful hearts, we warmly invite you to open this letter and join us for an unforgettable birthday evening.')}
                      </p>

                      {/* Editorial Letter Date, Time & Venue Dispatch Ledger */}
                      <div
                        className={`relative z-10 w-full max-w-[310px] sm:max-w-[340px] mx-auto my-1.5 px-3 py-2 rounded-xl border ${
                          theme === 'light'
                            ? 'bg-[#fbf5e8]/95 border-[#c9972c]/45 shadow-xs'
                            : 'bg-[#1a1221]/85 border-[#d4af37]/35 shadow-xs'
                        }`}
                      >
                        {/* Month & Year Kicker */}
                        <div
                          className={`text-[10.5px] font-bold tracking-[0.24em] uppercase mb-1 flex items-center justify-center gap-1.5 ${
                            theme === 'light' ? 'text-[#8a5d1c]' : 'text-[#fde047]'
                          }`}
                        >
                          <span>
                            {(() => {
                              if (eventDate) {
                                const d = new Date(eventDate);
                                if (!isNaN(d.getTime())) {
                                  return `${d.toLocaleString('en-US', { month: 'long' }).toUpperCase()} · ${d.getFullYear()}`;
                                }
                              }
                              return 'DECEMBER · CELEBRATION';
                            })()}
                          </span>
                        </div>

                        {/* Day · Date Number · Time Ledger with Tabular Numerals */}
                        <div
                          className={`w-full border-t border-b py-1 flex items-center justify-between px-2 tabular-nums ${
                            theme === 'light'
                              ? 'border-[#c9972c]/35 text-[#3d2710]'
                              : 'border-[#d4af37]/30 text-[#f5e6c8]'
                          }`}
                        >
                          <span className="font-bold tracking-wider uppercase text-[11px] sm:text-xs">
                            {(() => {
                              if (eventDate) {
                                const d = new Date(eventDate);
                                if (!isNaN(d.getTime())) {
                                  return d.toLocaleString('en-US', { weekday: 'short' }).toUpperCase();
                                }
                              }
                              return 'SATURDAY';
                            })()}
                          </span>
                          <span
                            className={`text-2xl sm:text-3xl font-black leading-none px-2 tabular-nums ${
                              theme === 'light' ? 'text-[#9a3412]' : 'text-[#fde047]'
                            }`}
                          >
                            {(() => {
                              if (eventDate) {
                                const d = new Date(eventDate);
                                if (!isNaN(d.getTime())) {
                                  return String(d.getDate());
                                }
                                const m = eventDate.match(/(\d{1,2})/);
                                if (m) return m[1];
                              }
                              return '12';
                            })()}
                          </span>
                          <span className="font-bold tracking-wider uppercase text-[11px] sm:text-xs tabular-nums">
                            {eventTime || '06:30 PM'}
                          </span>
                        </div>

                        {/* Expandable Location Dispatch */}
                        <div className="mt-1.5 flex flex-col items-center">
                          <button
                            type="button"
                            onClick={() => setIsLocationExpanded(!isLocationExpanded)}
                            className={`flex items-center justify-center gap-1 text-[10.5px] font-semibold tracking-wide transition-colors cursor-pointer max-w-full ${
                              theme === 'light'
                                ? 'text-[#6e4715] hover:text-[#9a3412]'
                                : 'text-[#e6c678] hover:text-[#fde047]'
                            }`}
                          >
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[215px] sm:max-w-[245px]">
                              {eventLocation || 'Suon Monorom Sky Lounge & Restaurant (Koh Pich)'}
                            </span>
                            <ChevronDown
                              className={`w-3 h-3 transition-transform duration-200 shrink-0 ${
                                isLocationExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          <AnimatePresence>
                            {isLocationExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className={`w-full mt-1.5 pt-1.5 border-t text-center ${
                                  theme === 'light' ? 'border-[#c9972c]/25' : 'border-[#d4af37]/25'
                                }`}
                              >
                                <p className="text-[11px] font-medium mb-1">
                                  {eventLocation || 'Suon Monorom Sky Lounge & Restaurant, Koh Pich, Phnom Penh'}
                                </p>
                                <a
                                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                    eventLocation || 'Suon Monorom Sky Lounge Koh Pich Phnom Penh'
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#8a5d1c] hover:bg-[#714a14] text-white text-[10px] font-bold shadow-xs transition-all"
                                >
                                  <MapPin className="w-3 h-3 text-[#fde047]" />
                                  <span>{language === 'kh' ? 'មើលទីតាំងលើផែនទី Google Maps' : 'View on Google Maps'}</span>
                                </a>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </motion.div>

                    {/* Front Envelope Pocket V-Flaps & Wax-Sealed Open Message Letter CTA */}
                    <motion.div
                      animate={
                        isOpening
                          ? { y: 76, opacity: 0, scale: 0.96 }
                          : { y: 0, opacity: 1, scale: 1 }
                      }
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="relative z-20 w-full -mt-10 sm:-mt-11 pt-3 pb-1 flex flex-col items-center"
                    >
                      {/* SVG Front Envelope Pocket Wings & Bottom V-Fold */}
                      <svg
                        viewBox="0 0 400 110"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-24 sm:h-26 z-0 drop-shadow-[0_-6px_16px_rgba(0,0,0,0.22)]"
                      >
                        <defs>
                          <linearGradient id="bdayPocketLeftGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor={theme === 'light' ? '#dfd0b4' : '#2a1a32'} />
                            <stop offset="100%" stopColor={theme === 'light' ? '#c8b087' : '#1b1022'} />
                          </linearGradient>
                          <linearGradient id="bdayPocketBottomGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor={theme === 'light' ? '#e7dac2' : '#32203c'} />
                            <stop offset="100%" stopColor={theme === 'light' ? '#cdb58c' : '#1e1325'} />
                          </linearGradient>
                        </defs>
                        {/* Left & Right Diagonal Envelope Wings */}
                        <polygon
                          points="0,0 200,64 0,110"
                          fill="url(#bdayPocketLeftGrad)"
                          stroke="#d4af37"
                          strokeWidth="1.2"
                          strokeOpacity="0.55"
                        />
                        <polygon
                          points="400,0 200,64 400,110"
                          fill="url(#bdayPocketLeftGrad)"
                          stroke="#d4af37"
                          strokeWidth="1.2"
                          strokeOpacity="0.55"
                        />
                        {/* Bottom V-Flap Pocket */}
                        <polygon
                          points="0,110 200,34 400,110"
                          fill="url(#bdayPocketBottomGrad)"
                          stroke="#d4af37"
                          strokeWidth="1.5"
                          strokeOpacity="0.7"
                        />
                      </svg>

                      {/* Royal Wax-Sealed Open Message Letter Button */}
                      <motion.button
                        id="open-invitation-btn"
                        onClick={handleOpenInvitation}
                        disabled={isOpening}
                        whileHover={{ scale: 1.04, y: -2 }}
                        whileTap={{ scale: 0.96 }}
                        className="relative z-10 group w-auto max-w-[285px] sm:max-w-[310px] min-h-[46px] mx-auto py-2.5 px-6 sm:px-7 rounded-full text-xs sm:text-sm font-bold text-[#fffdf9] bg-gradient-to-r from-[#7c1d2e] via-[#991b1b] to-[#6b1624] hover:from-[#8f2235] hover:to-[#7c1d2e] shadow-[0_10px_28px_rgba(124,29,46,0.48),0_0_18px_rgba(212,175,55,0.35)] border-2 border-[#e6c678] flex items-center justify-center gap-2.5 transition-all duration-200 overflow-hidden cursor-pointer whitespace-nowrap"
                      >
                        <div className="pointer-events-none absolute inset-0 z-[1] -translate-x-[100%] bg-gradient-to-r from-transparent via-[#fde047]/35 to-transparent transition-transform duration-1000 group-hover:translate-x-[100%]" />

                        <div className="relative z-[2] flex items-center justify-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#fde047] via-[#d4af37] to-[#9a6d16] text-[#4a121b] flex items-center justify-center shadow-inner shrink-0">
                            <MailOpen className="w-3.5 h-3.5" />
                          </span>
                          <span
                            className="tracking-wide text-[#fffdf9] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] font-bold text-xs sm:text-sm whitespace-nowrap"
                            style={{ fontFamily: "'Noto Serif Khmer', 'Playfair Display', serif" }}
                          >
                            {isOpening
                              ? (language === 'kh' ? 'កំពុងបើកសំបុត្រ...' : 'Opening Letter...')
                              : (language === 'kh' ? 'សូមចុចបើកសំបុត្រអញ្ជើញ' : 'Open Birthday Letter')}
                          </span>
                          <Sparkles className="w-3.5 h-3.5 text-[#fde047] shrink-0" />
                        </div>
                      </motion.button>
                    </motion.div>
                  </div>
                ) : isHousewarming ? (
                  <KhmerNatureHousewarmingCover
                    groom={groom}
                    bride={bride}
                    groomEn={groomEn}
                    brideEn={brideEn}
                    singlePerson={singlePerson}
                    subtitleKh={subtitleKh}
                    subtitleEn={subtitleEn}
                    titleShape={titleTextShape}
                    ribbonLabel={ribbonLabel}
                    guestName={guestName}
                    language={language}
                    theme={theme}
                    isOpening={isOpening}
                    isAdmin={Boolean(isAdmin && allowQuickEdit)}
                    savedGuestsList={savedGuestsList}
                    eventDate={eventDate}
                    eventTime={eventTime}
                    eventLocation={eventLocation}
                    coverBackground={coverBackground}
                    eventImage={resolvedPortraitCandidate}
                    primaryColor={primaryColor}
                    coverEnNameColor={coverEnNameColor}
                    coverEnFontFamily={coverEnFontFamily}
                    guestNameFontFamily={resolvedGuestFontFamily}
                    guestNameFontSize={guestNameFontSize}
                    activeEnvelopeColor={activeEnvelopeColor}
                    isPlayingMusic={isPlayingMusic}
                    onToggleMusic={toggleMusicPlay}
                    onRestartMusic={() => {
                      const audio = document.getElementById('wedding-audio') as HTMLAudioElement | null;
                      if (audio) {
                        audio.currentTime = 0;
                        audio.play().catch(() => {});
                        setIsPlayingMusic(true);
                      }
                    }}
                    onToggleLanguage={onToggleLanguage}
                    onOpenDesignTab={onOpenDesignTab}
                    onSelectFromDropbox={handleSelectFromDropbox}
                    onOpenAddGuestModal={onOpenAddGuestModal}
                    onUpdateGuestName={onUpdateGuestName}
                    onOpenInvitation={handleOpenInvitation}
                  />
                ) : (
                  <>
                    {/* Refined Cotton-Paper Envelope Contrast Scrim */}
                    <div
                      className={`absolute inset-0 pointer-events-none transition-opacity ${
                        theme === 'light'
                          ? 'bg-gradient-to-b from-[#fbf9f5]/42 via-[#f6f2ea]/18 to-[#efe8da]/48'
                          : 'bg-gradient-to-b from-[#1a1310]/70 via-[#1f1713]/56 to-[#140e0b]/76'
                      }`}
                    />

                    {/* Inner Foil Hairline Frame */}
                    <div
                      className={`absolute inset-2.5 sm:inset-3.5 rounded-[22px] border pointer-events-none z-10 ${
                        theme === 'light' ? 'border-[#a98445]/35' : 'border-[#e3c278]/35'
                      }`}
                    />
                    <div
                      className={`absolute inset-3.5 sm:inset-4.5 rounded-[19px] border pointer-events-none z-10 ${
                        theme === 'light' ? 'border-[#a98445]/18' : 'border-[#e3c278]/18'
                      }`}
                    />

                    {/* Khmer Royal Traditional Corner Filigrees in Antique Burnished Gold */}
                    <div className="absolute top-2.5 left-2.5 z-10">
                      <KhmerCornerKbach position="top-left" className="w-11 h-11 sm:w-13 sm:h-13" color={theme === 'light' ? '#9e7228' : '#e6c678'} />
                    </div>
                    <div className="absolute top-2.5 right-2.5 z-10">
                      <KhmerCornerKbach position="top-right" className="w-11 h-11 sm:w-13 sm:h-13" color={theme === 'light' ? '#9e7228' : '#e6c678'} />
                    </div>
                    <div className="absolute bottom-2.5 left-2.5 z-10">
                      <KhmerCornerKbach position="bottom-left" className="w-11 h-11 sm:w-13 sm:h-13" color={theme === 'light' ? '#9e7228' : '#e6c678'} />
                    </div>
                    <div className="absolute bottom-2.5 right-2.5 z-10">
                      <KhmerCornerKbach position="bottom-right" className="w-11 h-11 sm:w-13 sm:h-13" color={theme === 'light' ? '#9e7228' : '#e6c678'} />
                    </div>

                    {/* Floating Animations */}
                    {isBirthday ? (
                      <FloatingBalloonsAndGifts />
                    ) : (
                      <FloatingEngagementRingsAndSparkles />
                    )}

                    {/* Top Section: Stationery Header & Envelope Seal Monogram */}
                    {(() => {
                      const isDefaultEngageAccent =
                        !primaryColor ||
                        primaryColor.toLowerCase() === '#f5b80f' ||
                        primaryColor.toLowerCase() === '#f43f5e';
                      const engageAccentColor = isDefaultEngageAccent
                        ? theme === 'light'
                          ? '#7d5318'
                          : '#ebd088'
                        : primaryColor;
                      const engageInkColor =
                        envelopeThemeColor && envelopeThemeColor.trim()
                          ? envelopeThemeColor.trim()
                          : theme === 'light'
                          ? '#2b1a10'
                          : '#fbf3e3';
                      const engageEnNameColor =
                        !coverEnNameColor || coverEnNameColor.toLowerCase() === '#fde047'
                          ? theme === 'light'
                            ? '#8a5d1c'
                            : '#e6c477'
                          : coverEnNameColor;
                      const engageMonogramColor =
                        !coverMonogramColor || coverMonogramColor.toLowerCase() === '#f5b80f'
                          ? theme === 'light'
                            ? '#7a4f14'
                            : '#f4d584'
                          : coverMonogramColor;

                      return (
                        <motion.div
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                          className="flex flex-col items-center relative z-10 pt-2 sm:pt-3 w-full"
                        >
                          {/* Subtle Envelope Kicker */}
                          <span
                            className={`text-[10.5px] sm:text-[11px] font-khmer font-semibold tracking-[0.14em] mb-0.5 ${
                              theme === 'light' ? 'text-[#7d5318]' : 'text-[#ebd088]'
                            }`}
                          >
                            {language === 'kh' ? 'លិខិតអញ្ជើញពិធីភ្ជាប់ពាក្យ' : 'BETROTHAL INVITATION'}
                          </span>

                          {/* Curved / Shaped Heading */}
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7 }}
                            className="flex justify-center mb-0.5 select-none w-full"
                          >
                            <ShapedTitleText
                              text={(language === 'kh' ? subtitleKh : subtitleEn) || ''}
                              shape={titleTextShape || 'arch-up'}
                              color={engageAccentColor}
                              fontFamily={language === 'kh' ? "'Moul', 'Moulpali', serif" : "'Cormorant Garamond', 'Playfair Display', serif"}
                              className="w-full max-w-[290px] sm:max-w-[350px]"
                            />
                          </motion.div>

                          {/* Couple / Host Names */}
                          <div className="space-y-0.5 my-1 flex flex-col items-center px-2">
                            <motion.h1
                              style={{
                                color: engageInkColor,
                                fontSize: 'clamp(1.12rem, 4.4vw, 1.42rem)',
                                fontWeight: 'normal',
                                fontFamily: "'Moul', serif",
                                lineHeight: '1.55',
                              }}
                              className="font-moul py-0.5 tracking-wide text-balance"
                            >
                              <span>{singlePerson ? groom : (bride ? `${groom} & ${bride}` : groom)}</span>
                            </motion.h1>

                            {/* English Name Below */}
                            <motion.p
                              initial={{ opacity: 0, y: 3 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.6, delay: 0.15 }}
                              style={{
                                color: engageEnNameColor,
                                fontFamily: coverEnFontFamily || "'Cormorant Garamond', 'Norican', serif",
                                fontSize: 'clamp(1rem, 4vw, 1.22rem)',
                                lineHeight: '1.35',
                                letterSpacing: '0.05em',
                              }}
                              className="font-semibold capitalize tracking-wider select-none"
                            >
                              <span>{singlePerson ? (groomEn || groom) : (brideEn ? `${groomEn || groom} & ${brideEn}` : (groomEn || (bride ? `${groom} & ${bride}` : groom)))}</span>
                            </motion.p>
                          </div>

                          <KhmerDividerKbach
                            className="w-44 sm:w-60 h-4 my-1.5 sm:my-2"
                            color={theme === 'light' ? '#9e7228' : '#e6c678'}
                          />

                          {/* Wax-Seal Style Khmer Gold Monogram Crest Seated at Envelope Flap Center */}
                          <motion.div
                            animate={{ y: [0, -2.5, 0] }}
                            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                            className="relative mt-0.5 mb-0.5 flex items-center justify-center"
                          >
                            <div
                              aria-label={
                                singlePerson
                                  ? `${groom} monogram (${groomInit})`
                                  : `${groom} & ${bride} monogram (${groomInit} & ${brideInit})`
                              }
                              className={`relative w-28 h-28 sm:w-34 sm:h-34 flex items-center justify-center rounded-full ${
                                theme === 'light'
                                  ? 'bg-[radial-gradient(circle,rgba(255,252,245,0.88)_0%,rgba(244,237,223,0.45)_62%,transparent_76%)]'
                                  : 'bg-[radial-gradient(circle,rgba(36,26,20,0.85)_0%,rgba(28,20,16,0.4)_62%,transparent_76%)]'
                              }`}
                            >
                              <img
                                src="/assets/template15/monogram-frame.webp"
                                alt={`${groom} & ${bride} monogram frame`}
                                draggable={false}
                                className={`w-full h-full object-contain select-none pointer-events-none ${
                                  theme === 'light'
                                    ? 'drop-shadow-[0_6px_14px_rgba(74,52,25,0.22)]'
                                    : 'drop-shadow-[0_6px_16px_rgba(235,208,136,0.3)]'
                                }`}
                              />
                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none px-5">
                                <div className="flex items-baseline justify-center gap-1 sm:gap-1.5 leading-none max-w-full truncate">
                                  <span
                                    className="font-bold leading-none"
                                    style={{
                                      fontFamily: monogramFontFamily,
                                      fontSize: `${monogramSizePx}px`,
                                      color: engageMonogramColor,
                                      textShadow:
                                        theme === 'light'
                                          ? '0 1px 1px rgba(255,255,255,0.95), 0 2px 6px rgba(122,79,20,0.22)'
                                          : '0 2px 4px rgba(0,0,0,0.85), 0 0 10px rgba(235,208,136,0.3)',
                                    }}
                                  >
                                    {groomInit}
                                  </span>
                                  {!singlePerson && (
                                    <>
                                      <span
                                        className="font-semibold leading-none opacity-90"
                                        style={{
                                          fontFamily: monogramFontFamily,
                                          fontSize: `${Math.max(14, Math.round(monogramSizePx * 0.56))}px`,
                                          color: engageMonogramColor,
                                          textShadow:
                                            theme === 'light'
                                              ? '0 1px 1px rgba(255,255,255,0.9)'
                                              : '0 2px 4px rgba(0,0,0,0.85)',
                                        }}
                                      >
                                        &amp;
                                      </span>
                                      <span
                                        className="font-bold leading-none"
                                        style={{
                                          fontFamily: monogramFontFamily,
                                          fontSize: `${monogramSizePx}px`,
                                          color: engageMonogramColor,
                                          textShadow:
                                            theme === 'light'
                                              ? '0 1px 1px rgba(255,255,255,0.95), 0 2px 6px rgba(122,79,20,0.22)'
                                              : '0 2px 4px rgba(0,0,0,0.85), 0 0 10px rgba(235,208,136,0.3)',
                                        }}
                                      >
                                        {brideInit}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </motion.div>
                      );
                    })()}

                    {/* Middle Section: Guest */}
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.75, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="relative z-10 my-1.5 sm:my-2.5 text-center w-full flex flex-col items-center"
                    >
                      {/* Database Guests Drop Box */}
                      {isAdmin && allowQuickEdit && savedGuestsList.length > 0 && (
                        <div className="w-full max-w-[290px] sm:max-w-[330px] mb-2 flex items-center justify-center">
                          <select
                            id="guest-database-dropbox-select"
                            value={savedGuestsList.some((g) => g.name === guestName) ? guestName : ''}
                            onChange={(e) => handleSelectFromDropbox(e.target.value)}
                            className={`w-full px-3 py-1.5 rounded-xl font-khmer text-xs border shadow-sm focus:outline-none focus:ring-2 cursor-pointer backdrop-blur-sm transition-all ${
                              theme === 'light'
                                ? 'bg-[#fcfaf5]/95 text-[#3a2517] border-[#b59356]/55 focus:ring-[#b59356]/40'
                                : 'bg-[#261c17]/95 text-[#f7ebd4] border-[#d6b66f]/45 focus:ring-[#d6b66f]/40'
                            }`}
                          >
                            <option value="" disabled>
                              {language === 'kh' ? '▼ ជ្រើសរើសឈ្មោះភ្ញៀវពីបញ្ជី (Drop box)...' : '▼ Select Guest from Database (Drop box)...'}
                            </option>
                            {savedGuestsList.map((g, idx) => (
                              <option key={g.id ? `${g.id}-${idx}` : `db-guest-${idx}`} value={g.name} className="bg-white text-neutral-800 py-1">
                                {g.name} {g.categoryLabelKh ? `(${language === 'kh' ? g.categoryLabelKh : (g.categoryLabelEn || g.categoryLabelKh)})` : ''}
                              </option>
                            ))}
                            <option value="__ADD_NEW__" className="bg-amber-50 text-amber-900 font-bold">
                              + {language === 'kh' ? 'បន្ថែមភ្ញៀវថ្មី / Add Guest...' : '+ Add New Guest...'}
                            </option>
                          </select>
                        </div>
                      )}

                      <div
                        className={`relative w-full max-w-[330px] sm:max-w-[400px] mx-auto px-5 sm:px-7 py-2.5 sm:py-3 rounded-2xl border backdrop-blur-md transition-transform duration-300 hover:scale-[1.015] ${
                          theme === 'light'
                            ? 'bg-gradient-to-b from-[#fffefb]/94 via-[#faf6ed]/92 to-[#f3ead9]/94 border-[#b59356]/50 shadow-[0_10px_26px_rgba(72,50,24,0.12),inset_0_1px_0_rgba(255,255,255,0.95)]'
                            : 'bg-gradient-to-b from-[#281e19]/94 via-[#1f1713]/94 to-[#18120e]/94 border-[#d6b66f]/45 shadow-[0_14px_34px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,235,190,0.18)]'
                        }`}
                      >
                        {/* Inner Double Hairline Trim */}
                        <div
                          className={`pointer-events-none absolute inset-[5px] rounded-[12px] border ${
                            theme === 'light' ? 'border-[#a98445]/22' : 'border-[#e3c278]/25'
                          }`}
                        />
                        {/* Subtle Corner Diamond Accents */}
                        <span className={`pointer-events-none absolute top-2 left-2 w-1.5 h-1.5 rotate-45 ${theme === 'light' ? 'bg-[#9e7228]/55' : 'bg-[#e3c278]/70'}`} />
                        <span className={`pointer-events-none absolute top-2 right-2 w-1.5 h-1.5 rotate-45 ${theme === 'light' ? 'bg-[#9e7228]/55' : 'bg-[#e3c278]/70'}`} />
                        <span className={`pointer-events-none absolute bottom-2 left-2 w-1.5 h-1.5 rotate-45 ${theme === 'light' ? 'bg-[#9e7228]/55' : 'bg-[#e3c278]/70'}`} />
                        <span className={`pointer-events-none absolute bottom-2 right-2 w-1.5 h-1.5 rotate-45 ${theme === 'light' ? 'bg-[#9e7228]/55' : 'bg-[#e3c278]/70'}`} />

                        {/* Invitation Label Kicker with Hairline Dividers */}
                        <div className="relative z-10 flex items-center justify-center gap-2.5 mb-1">
                          <span className={`h-px w-6 sm:w-8 ${theme === 'light' ? 'bg-gradient-to-r from-transparent to-[#9e7228]/55' : 'bg-gradient-to-r from-transparent to-[#e3c278]/60'}`} />
                          <span
                            className={`text-[11px] sm:text-xs font-khmer font-semibold tracking-[0.06em] ${
                              theme === 'light' ? 'text-[#7d5318]' : 'text-[#ebd088]'
                            }`}
                          >
                            {ribbonLabel}
                          </span>
                          <span className={`h-px w-6 sm:w-8 ${theme === 'light' ? 'bg-gradient-to-l from-transparent to-[#9e7228]/55' : 'bg-gradient-to-l from-transparent to-[#e3c278]/60'}`} />
                        </div>

                        {/* Guest Name Display */}
                        <div className="relative z-10 flex items-center justify-center">
                          <span
                            className={`truncate max-w-[270px] sm:max-w-[340px] font-medium tracking-wide ${
                              theme === 'light'
                                ? 'text-[#2b1a10]'
                                : 'text-[#fcf4e4] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]'
                            }`}
                            style={{
                              fontFamily: resolvedGuestFontFamily || "'Moul', serif",
                              fontSize: '14px',
                              lineHeight: '1.75',
                            }}
                          >
                            {guestName && guestName !== 'Your Name' ? guestName : (language === 'kh' ? 'ភ្ញៀវកិត្តិយស' : 'Honored Guest')}
                          </span>
                        </div>
                      </div>
                    </motion.div>

                    {/* Bottom Action Button */}
                    <div className="relative z-10 w-full flex flex-col items-center">
                      {isHousewarming ? (
                        <div className="relative w-full max-w-[320px] sm:max-w-[340px] mx-auto select-none">
                          {/* Slide Track Container */}
                          <div
                            id="open-invitation-btn"
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              if (!isOpening) handleOpenInvitation();
                            }}
                            className="relative w-full h-14 sm:h-16 rounded-full bg-gradient-to-r from-emerald-950/95 via-teal-900/90 to-amber-950/95 border-2 border-amber-300/80 shadow-[0_10px_30px_rgba(5,150,105,0.4),inset_0_2px_6px_rgba(255,255,255,0.2)] p-1.5 flex items-center justify-between overflow-hidden cursor-pointer backdrop-blur-md group"
                          >
                            {/* Animated Background Shimmer Glow */}
                            <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-emerald-500/15 via-amber-400/25 to-emerald-500/15 animate-pulse" />

                            {/* Centered Guide Text with Moving Chevrons */}
                            <div className="absolute inset-0 z-[1] flex items-center justify-center pl-10 pr-4 pointer-events-none">
                              <span
                                className="text-xs sm:text-sm font-bold text-amber-100 flex items-center gap-1.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]"
                                style={{ fontFamily: "'Noto Serif Khmer', serif" }}
                              >
                                <span>{isOpening ? (language === 'kh' ? 'កំពុងបើក...' : 'Opening...') : (language === 'kh' ? 'អូសទៅស្តាំដើម្បីបើកធៀប' : 'Slide right to open')}</span>
                                <motion.span
                                  animate={{ x: [0, 6, 0] }}
                                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                                  className="text-amber-300 font-bold flex items-center"
                                >
                                  <ChevronsRight className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
                                </motion.span>
                              </span>
                            </div>

                            {/* Draggable Golden Housewarming Knob */}
                            <motion.div
                              drag="x"
                              dragConstraints={{ left: 0, right: 230 }}
                              dragElastic={0.15}
                              dragMomentum={false}
                              onDragEnd={(_, info) => {
                                if (info.offset.x > 110 || info.velocity.x > 250) {
                                  handleOpenInvitation();
                                }
                              }}
                              whileHover={{ scale: 1.06 }}
                              whileTap={{ scale: 0.96 }}
                              className="relative z-[2] w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-gradient-to-br from-[#fff7d1] via-[#f5b80f] to-[#b47d10] border-2 border-white shadow-[0_4px_15px_rgba(0,0,0,0.4),0_0_12px_rgba(245,184,15,0.6)] flex items-center justify-center cursor-grab active:cursor-grabbing shrink-0"
                            >
                              <Home className="w-5 h-5 sm:w-6 sm:h-6 text-amber-950 filter drop-shadow-xs" />
                            </motion.div>

                            {/* Right End Target Icon */}
                            <div className="relative z-[1] w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-white/10 border border-amber-300/40 flex items-center justify-center shrink-0">
                              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-spin" style={{ animationDuration: '8s' }} />
                            </div>
                          </div>
                        </div>
                      ) : isBirthday ? (
                        <motion.button
                          id="open-invitation-btn"
                          onClick={handleOpenInvitation}
                          disabled={isOpening}
                          whileHover={{ scale: 1.05, y: -2 }}
                          whileTap={{ scale: 0.95 }}
                          className="relative group w-auto max-w-[220px] sm:max-w-[240px] mx-auto py-2.5 sm:py-3 px-5 sm:px-6 rounded-full text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-600 shadow-[0_10px_25px_rgba(168,85,247,0.5),0_0_20px_rgba(236,72,153,0.35)] border-2 border-pink-300/80 flex items-center justify-center gap-2.5 transition-all duration-300 overflow-hidden cursor-pointer"
                        >
                          {/* Shimmer sweep */}
                          <div className="pointer-events-none absolute inset-0 z-[1] -translate-x-[100%] bg-gradient-to-r from-transparent via-white/50 to-transparent transition-transform duration-1000 group-hover:translate-x-[100%]" />

                          <div className="relative z-[2] flex items-center justify-center gap-2">
                            <Cake className="w-4 h-4 text-yellow-300 animate-bounce shrink-0" />
                            <span
                              className="tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] font-bold text-xs sm:text-sm"
                              style={{ fontFamily: "'Noto Serif Khmer', serif" }}
                            >
                              {isOpening
                                ? (language === 'kh' ? 'កំពុងបើក...' : 'Opening...')
                                : (language === 'kh' ? 'បើកធៀបខួបកំណើត' : 'Open Birthday Card')}
                            </span>
                            <Sparkles className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                          </div>
                        </motion.button>
                      ) : (
                        <motion.button
                          id="open-invitation-btn"
                          onClick={handleOpenInvitation}
                          disabled={isOpening}
                          whileHover={{ scale: 1.02, y: -1 }}
                          whileTap={{ scale: 0.98 }}
                          className={`relative group w-full max-w-[320px] sm:max-w-[368px] min-h-[54px] sm:min-h-[58px] mx-auto py-2.5 sm:py-3 px-3.5 sm:px-4 rounded-2xl font-bold flex items-center justify-between gap-3 transition-all duration-200 overflow-hidden cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 disabled:opacity-70 disabled:cursor-wait ${
                            theme === 'light'
                              ? 'bg-gradient-to-b from-[#3d2819] via-[#2b1a10] to-[#1e110a] hover:from-[#493020] hover:via-[#342014] hover:to-[#24150c] text-[#f9e9c4] border border-[#c8a35a]/75 shadow-[0_12px_28px_rgba(48,29,14,0.28),inset_0_1px_0_rgba(255,236,195,0.22)]'
                              : 'bg-gradient-to-b from-[#f6df9d] via-[#dfc070] to-[#c2993d] hover:from-[#fbe9b4] hover:via-[#e8ca7d] hover:to-[#cca347] text-[#23140b] border border-[#fff4d2]/75 shadow-[0_12px_28px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.65)]'
                          }`}
                        >
                          {/* Subtle Inner Hairline Frame */}
                          <span
                            className={`pointer-events-none absolute inset-[3px] rounded-[13px] border z-[1] ${
                              theme === 'light' ? 'border-[#e6c678]/28' : 'border-[#fff9e2]/45'
                            }`}
                          />

                          {/* Hover-Only Diagonal Light Sheen */}
                          <span className="pointer-events-none absolute inset-0 z-[1] -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />

                          {/* Left Embossed Envelope Medallion */}
                          <span
                            className={`relative z-[2] w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-sm shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                              theme === 'light'
                                ? 'bg-gradient-to-b from-[#f4dc96] to-[#cda349] text-[#2b1a10] border border-[#fff4d6]/70'
                                : 'bg-gradient-to-b from-[#33131d] to-[#1a080e] text-[#f6d983] border border-[#f5d06b]/45'
                            }`}
                          >
                            <MailOpen className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                          </span>

                          {/* Center Text Hierarchy */}
                          <span className="relative z-[2] flex flex-col items-center justify-center flex-1 min-w-0 px-1 text-center">
                            <span
                              className={`font-bold tracking-wide text-[14px] sm:text-[15px] leading-snug truncate max-w-full ${
                                theme === 'light' ? 'text-[#fbf0d6]' : 'text-[#23140b]'
                              }`}
                              style={{ fontFamily: "'Noto Serif Khmer', serif" }}
                            >
                              {isOpening
                                ? (language === 'kh' ? 'កំពុងបើកសំបុត្រ...' : 'Opening Invitation...')
                                : (language === 'kh' ? 'បើកសំបុត្រអញ្ជើញ' : 'Open Invitation')}
                            </span>
                            <span
                              className={`text-[10.5px] sm:text-[11px] font-medium tracking-wide leading-tight mt-0.5 truncate max-w-full ${
                                theme === 'light' ? 'text-[#e5c988]/85' : 'text-[#4a250a]/85'
                              }`}
                            >
                              {language === 'kh' ? 'ចុចដើម្បីទស្សនាធៀប' : 'Tap to view invitation'}
                            </span>
                          </span>

                          {/* Right Functional Directional Affordance */}
                          <span
                            className={`relative z-[2] w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5 shrink-0 ${
                              theme === 'light'
                                ? 'bg-[#f6df9d]/12 border-[#f6df9d]/25 text-[#f6df9d] group-hover:bg-[#f6df9d]/20'
                                : 'bg-[#261005]/10 border-[#261005]/15 text-[#261005] group-hover:bg-[#261005]/15'
                            }`}
                          >
                            <ChevronRight className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                          </span>
                        </motion.button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
