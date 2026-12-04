import { useState, useEffect, useMemo, useRef, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Share2,
  Copy,
  Check,
  Send,
  Sparkles,
  Link2,
  ExternalLink,
  MessageCircle,
  QrCode,
  Users,
  Plus,
  Trash2,
  Download,
  MailOpen,
  Loader2,
  Smartphone,
  CheckCircle2,
  Table,
  Search,
  Heart,
  Home,
  Cake,
  Crown,
  Type,
} from 'lucide-react';
import { Language, WeddingEvent } from '../types';
import { ThemeMode } from './ThemeToggle';
import {
  decodeKhmerQueryValue,
  getDefaultShareDomain,
  getPublicShareUrl,
  getCachedShortUrl,
  getInstantShareUrl,
  shortenUrl,
  getPreferredVercelOrigin,
  PUBLIC_APP_URL,
  VERCEL_APP_URL,
  KHMER_SHARE_FONTS,
  resolveKhmerFontSlug,
  resolveKhmerFontFamily,
} from '../lib/shareUrl';
import { fetchGuestsFromFirebase, deleteGuestFromFirebase } from '../lib/firebaseGuests';
import { fetchUserTemplatesFromFirebase, saveEventReliable } from '../lib/firebaseServices';
import { isFirestoreKnownUnavailable } from '../lib/firebase';
import { GuestPreset } from '../data/guests';
import { EVENT_PRESETS, findTemplatePreset, getCategoryCoverImage } from '../data/eventTemplates';
import {
  buildAllShareTemplates,
  buildInvitationMeta,
  InvitationCategory,
  isInvalidCoverValue,
  isModernWeddingEvent,
  readShareTemplatesStorageState,
  rehydrateEventPortraitFields,
  resolveSelectedShareTemplateId,
  ShareTemplateOption,
} from '../utils/shareMeta';
import { getEventTimestampMs, pickNewestDatabaseEvent } from '../utils/saveHelpers';
import {
  extractScopeFromEventId,
  getScopedEventId,
  getUserStorageKey,
  resolveUserScope,
  stripScopedEventId,
} from '../lib/userScope';

interface ShareInvitationModalProps {
  isOpen: boolean;
  onClose: () => void;
  guestName: string;
  onUpdateGuestName?: (newName: string) => void;
  onSelectCategory?: (category: InvitationCategory) => void;
  onSelectTemplate?: (eventData: WeddingEvent, category: InvitationCategory) => Promise<WeddingEvent | void> | void;
  currentEvent?: WeddingEvent;
  language: Language;
  eventId?: string;
  eventType?: string;
  eventName?: string;
  singlePerson?: boolean;
  groom?: string;
  bride?: string;
  weddingDate?: string;
  locationName?: string;
  coverImage?: string;
  theme?: ThemeMode;
  isAdmin?: boolean;
  userScope?: string;
}

export default function ShareInvitationModal({
  isOpen,
  onClose,
  guestName,
  onUpdateGuestName,
  onSelectCategory,
  onSelectTemplate,
  currentEvent,
  language,
  eventId = 'cmgrawhnk0003le0434762j7n',
  eventType,
  eventName,
  singlePerson = false,
  groom = 'រ៉ូ ម៉ាឡេ',
  bride = 'អួម វល្ខ័ក',
  weddingDate = 'ថ្ងៃអាទិត្យ ទី១៨ ខែឧសភា ឆ្នាំ២០២៥',
  locationName = 'សាលមហោស្រពកោះពេជ្រ (Koh Pich) អគារ G',
  coverImage,
  theme = 'dark',
  isAdmin = false,
  userScope,
}: ShareInvitationModalProps) {
  const isLight = theme === 'light';
  const cleanedPropScope =
    userScope && userScope.trim() && userScope.trim() !== 'guest_public' ? userScope.trim() : '';
  const effectiveScope =
    cleanedPropScope ||
    currentEvent?.ownerId ||
    extractScopeFromEventId(currentEvent?.id || eventId) ||
    resolveUserScope().scopeId;
  const [activeTab, setActiveTab] = useState<'single' | 'batch' | 'qrcode'>('single');
  const [targetGuest, setTargetGuest] = useState(() => {
    const decoded = decodeKhmerQueryValue(guestName);
    return decoded && decoded !== 'Your Name' ? decoded : '';
  });
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shortUrlState, setShortUrlState] = useState<{ targetUrl: string; shortUrl: string } | null>(null);
  const [loadingShort, setLoadingShort] = useState<boolean>(false);
  const [qrMode, setQrMode] = useState<'short' | 'direct'>('short');
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [cloudSyncVersion, setCloudSyncVersion] = useState<number>(0);
  const pendingTemplateSaveRef = useRef<Promise<unknown> | null>(null);

  const fallbackCurrentEvent = useMemo(() => {
    if (currentEvent) return currentEvent;
    if (!eventId && !eventType && !eventName) return undefined;
    return {
      id: eventId,
      templateId: undefined as string | undefined,
      eventType,
      name: eventName,
      singlePerson,
      groom,
      bride,
      date: weddingDate,
      location: locationName,
      cover_image: coverImage,
      image: coverImage,
    };
  }, [currentEvent, eventId, eventType, eventName, singlePerson, groom, bride, weddingDate, locationName, coverImage]);

  const isCloudSyncedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen || !effectiveScope || effectiveScope === 'guest_public') {
      isCloudSyncedRef.current = false;
      return;
    }
    let cancelled = false;
    const localState = readShareTemplatesStorageState(effectiveScope);
    const extraCustomIds = (localState.customTemplates || [])
      .map((c: any) => String(c?.id || ''))
      .filter(Boolean);
    fetchUserTemplatesFromFirebase(effectiveScope, {
      forceServer: true,
      extraEventIds: extraCustomIds,
    })
      .then((cloudEvents) => {
        if (cancelled) return;
        isCloudSyncedRef.current = true;
        const safeCloud = Array.isArray(cloudEvents) ? cloudEvents : [];
        let updatedAny = false;
        const cloudById = new Map<string, WeddingEvent>();
        for (const rawEvt of safeCloud) {
          const evt = rehydrateEventPortraitFields(rawEvt);
          if (!evt || typeof evt !== 'object' || !evt.id) continue;
          const canonicalScopedId = getScopedEventId(evt.id, effectiveScope);
          const normalizedEvt: WeddingEvent = { ...evt, id: canonicalScopedId };
          cloudById.set(canonicalScopedId, normalizedEvt);

          const strippedId = stripScopedEventId(canonicalScopedId);
          const matchedPreset =
            (strippedId ? findTemplatePreset(strippedId) : undefined) ||
            (normalizedEvt.templateId ? findTemplatePreset(normalizedEvt.templateId) : undefined);
          const resolvedTemplateId = normalizedEvt.templateId || matchedPreset?.id || '';

          const scopedKey = getUserStorageKey(`wedding_template_saved_${canonicalScopedId}`, effectiveScope);
          const strippedKey = strippedId
            ? getUserStorageKey(`wedding_template_saved_${strippedId}`, effectiveScope)
            : '';
          const templateKey =
            resolvedTemplateId && resolvedTemplateId !== strippedId
              ? getUserStorageKey(`wedding_template_saved_${resolvedTemplateId}`, effectiveScope)
              : '';
          try {
            const incomingMs = getEventTimestampMs(normalizedEvt);
            const keysToCheck = [scopedKey, strippedKey, templateKey].filter(Boolean);
            let shouldWrite = false;
            for (const k of keysToCheck) {
              const raw = localStorage.getItem(k);
              const parsed = raw ? JSON.parse(raw) : null;
              const existingMs = getEventTimestampMs(parsed);
              if (!parsed || incomingMs >= existingMs) {
                shouldWrite = true;
                break;
              }
            }
            if (shouldWrite) {
              const serialized = JSON.stringify({
                ...normalizedEvt,
                ...(resolvedTemplateId ? { templateId: resolvedTemplateId } : {}),
              });
              for (const k of keysToCheck) {
                localStorage.setItem(k, serialized);
              }
              updatedAny = true;
            }
          } catch {}
        }
        if (updatedAny && !cancelled) {
          setCloudSyncVersion((v) => v + 1);
        }

        // Push locally edited templates to Firestore ONLY when the local record is newer than cloud
        if (isAdmin) {
          const snapshot = readShareTemplatesStorageState(effectiveScope);
          const localCandidates = [
            ...(fallbackCurrentEvent ? [fallbackCurrentEvent] : []),
            ...Object.values(snapshot.savedEventsById),
          ];
          const groupedByScopedId = new Map<string, WeddingEvent[]>();
          for (const rawLocal of localCandidates) {
            if (!rawLocal || typeof rawLocal !== 'object' || !rawLocal.id) continue;
            const hydratedLocal = rehydrateEventPortraitFields(rawLocal as WeddingEvent) || (rawLocal as WeddingEvent);
            const rawStripped = stripScopedEventId(hydratedLocal.id);
            const preset =
              findTemplatePreset(rawStripped) ||
              (hydratedLocal.templateId ? findTemplatePreset(hydratedLocal.templateId) : undefined);
            const canonicalBaseId = preset?.sampleEvent?.id || rawStripped;
            const scopedId = getScopedEventId(canonicalBaseId, effectiveScope);
            const list = groupedByScopedId.get(scopedId) || [];
            list.push({
              ...hydratedLocal,
              id: scopedId,
              ...(preset?.id && !hydratedLocal.templateId ? { templateId: preset.id } : {}),
            });
            groupedByScopedId.set(scopedId, list);
          }

          for (const [scopedId, group] of groupedByScopedId.entries()) {
            const newestLocal = pickNewestDatabaseEvent<WeddingEvent>(group);
            if (!newestLocal) continue;
            const localMs = getEventTimestampMs(newestLocal);
            const cloudEvt = cloudById.get(scopedId);
            const cloudMs = getEventTimestampMs(cloudEvt);
            if (localMs > 0 && (!cloudEvt || localMs > cloudMs)) {
              void saveEventReliable(
                {
                  ...newestLocal,
                  id: scopedId,
                  ownerId: effectiveScope,
                },
                { skipRestApi: false, writeTimeoutMs: 7000 }
              ).catch(() => {});
            }
          }
        }
      })
      .catch(() => {
        isCloudSyncedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, effectiveScope, isAdmin, fallbackCurrentEvent]);

  const storageSnapshot = useMemo(() => {
    return readShareTemplatesStorageState(effectiveScope);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentEvent, effectiveScope, cloudSyncVersion]);

  const allShareTemplates = useMemo(
    () =>
      buildAllShareTemplates({
        presets: EVENT_PRESETS,
        deletedPresetIds: storageSnapshot.deletedPresetIds,
        savedEventsById: storageSnapshot.savedEventsById,
        savedEventsByType: storageSnapshot.savedEventsByType,
        customTemplates: storageSnapshot.customTemplates,
        currentEvent: fallbackCurrentEvent,
        lastActivePresetId: storageSnapshot.lastActivePresetId,
      }),
    [storageSnapshot, fallbackCurrentEvent]
  );

  const initialTemplateId = useMemo(
    () =>
      resolveSelectedShareTemplateId({
        options: allShareTemplates,
        currentEvent: fallbackCurrentEvent,
        lastActivePresetId: storageSnapshot.lastActivePresetId,
      }),
    [allShareTemplates, fallbackCurrentEvent, storageSnapshot.lastActivePresetId]
  );

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplateId);
  const wasOpenRef = useRef<boolean>(false);
  const hasUserSelectedTemplateRef = useRef<boolean>(false);
  const shortenSeqRef = useRef<number>(0);
  const [copyingAction, setCopyingAction] = useState<'link' | 'message' | null>(null);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      hasUserSelectedTemplateRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      hasUserSelectedTemplateRef.current = false;
      setSelectedTemplateId(initialTemplateId);
      const decoded = decodeKhmerQueryValue(guestName);
      setTargetGuest(decoded && decoded !== 'Your Name' ? decoded : '');
    } else if (!hasUserSelectedTemplateRef.current) {
      setSelectedTemplateId(initialTemplateId);
    }
  }, [isOpen, initialTemplateId, guestName]);

  const selectedTemplate: ShareTemplateOption =
    allShareTemplates.find((opt) => opt.templateId === selectedTemplateId) ||
    allShareTemplates[0] || {
      templateId: 'preset-wedding',
      eventId: eventId || 'cmgrawhnk0003le0434762j7n',
      category: 'wedding',
      titleKh: 'មង្គលការបែបប្រពៃណី',
      titleEn: 'Khmer Traditional Wedding',
      badgeKh: 'មង្គលការ',
      badgeEn: 'Wedding',
      accentColor: '#f5b80f',
      isCustom: false,
      hasSavedData: false,
      coverImage: coverImage || getCategoryCoverImage('wedding'),
      dateKh: weddingDate,
      dateEn: weddingDate,
      locationKh: locationName,
      locationEn: locationName,
      event: fallbackCurrentEvent || EVENT_PRESETS[0].sampleEvent,
    };

  const selectedCategory: InvitationCategory = selectedTemplate.category;
  const selectedEventData = selectedTemplate.event;

  const [selectedKhmerFontSlug, setSelectedKhmerFontSlug] = useState<string>(() =>
    resolveKhmerFontSlug(selectedEventData?.config?.guest_name_font_family)
  );
  const userSelectedFontByTemplateRef = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) {
      userSelectedFontByTemplateRef.current = {};
      return;
    }
    const pinnedSlug = userSelectedFontByTemplateRef.current[selectedTemplate.templateId];
    if (pinnedSlug) {
      setSelectedKhmerFontSlug(pinnedSlug);
      return;
    }
    const nextSlug = resolveKhmerFontSlug(selectedEventData?.config?.guest_name_font_family);
    setSelectedKhmerFontSlug(nextSlug);
  }, [isOpen, selectedTemplate.templateId, selectedEventData?.config?.guest_name_font_family]);

  const activeKhmerFontOption = useMemo(
    () => KHMER_SHARE_FONTS.find((f) => f.slug === selectedKhmerFontSlug) || KHMER_SHARE_FONTS[0],
    [selectedKhmerFontSlug]
  );
  const activeKhmerFontFamily =
    resolveKhmerFontFamily(selectedKhmerFontSlug) || activeKhmerFontOption.fontFamily;

  const handleSelectKhmerFont = (slug: string) => {
    const fontOpt = KHMER_SHARE_FONTS.find((f) => f.slug === slug) || KHMER_SHARE_FONTS[0];
    userSelectedFontByTemplateRef.current[selectedTemplate.templateId] = fontOpt.slug;
    setSelectedKhmerFontSlug(fontOpt.slug);
    const scopedId = getScopedEventId(selectedTemplate.eventId, effectiveScope);
    const strippedId = stripScopedEventId(scopedId);
    const updatedConfig = {
      ...(selectedEventData?.config || {}),
      guest_name_font_family: fontOpt.fontFamily,
      ...(!isInvalidCoverValue(mainCouplePortrait) ? { image: mainCouplePortrait } : {}),
    } as WeddingEvent['config'];
    const updatedEventData: WeddingEvent = {
      ...(selectedEventData as WeddingEvent),
      id: scopedId,
      templateId: (selectedEventData as WeddingEvent)?.templateId || selectedTemplate.templateId,
      eventType: selectedCategory,
      ...(effectiveScope !== 'guest_public' ? { ownerId: effectiveScope } : {}),
      ...(!isInvalidCoverValue(mainCouplePortrait)
        ? { image: mainCouplePortrait, cover_image: mainCouplePortrait }
        : {}),
      config: updatedConfig,
      updatedAt: new Date().toISOString(),
    };
    try {
      const serialized = JSON.stringify(updatedEventData);
      localStorage.setItem(getUserStorageKey(`wedding_template_saved_${scopedId}`, effectiveScope), serialized);
      if (strippedId) {
        localStorage.setItem(getUserStorageKey(`wedding_template_saved_${strippedId}`, effectiveScope), serialized);
      }
      if (selectedTemplate.templateId) {
        localStorage.setItem(
          getUserStorageKey(`wedding_template_saved_${selectedTemplate.templateId}`, effectiveScope),
          serialized
        );
      }
      localStorage.setItem(
        getUserStorageKey(`wedding_template_type_${selectedCategory}`, effectiveScope),
        serialized
      );
      localStorage.setItem(getUserStorageKey('wedding_custom_event_data', effectiveScope), serialized);
      localStorage.setItem(
        getUserStorageKey('wedding_last_custom_design_config', effectiveScope),
        JSON.stringify(updatedConfig)
      );
    } catch {}
    setCloudSyncVersion((v) => v + 1);
    if (typeof window !== 'undefined') {
      try {
        const currentUrl = new URL(window.location.href);
        if (currentUrl.searchParams.has('font') || currentUrl.searchParams.has('khFont')) {
          currentUrl.searchParams.set('font', fontOpt.slug);
          currentUrl.searchParams.delete('khFont');
          window.history.replaceState({}, '', currentUrl.toString());
        }
      } catch {}
      window.dispatchEvent(
        new CustomEvent('wedding:khmer-font-change', {
          detail: { slug: fontOpt.slug, fontFamily: fontOpt.fontFamily },
        })
      );
    }
    if (onSelectTemplate) {
      const saveResult = onSelectTemplate(updatedEventData, selectedCategory);
      if (saveResult && typeof (saveResult as Promise<unknown>).then === 'function') {
        const trackedPromise = Promise.resolve(saveResult).finally(() => {
          if (pendingTemplateSaveRef.current === trackedPromise) {
            pendingTemplateSaveRef.current = null;
          }
        });
        pendingTemplateSaveRef.current = trackedPromise;
      }
    }
  };

  const handleTemplateSelect = (opt: ShareTemplateOption) => {
    hasUserSelectedTemplateRef.current = true;
    setSelectedTemplateId(opt.templateId);
    const pinnedSlug = userSelectedFontByTemplateRef.current[opt.templateId];
    setSelectedKhmerFontSlug(pinnedSlug || resolveKhmerFontSlug(opt.event?.config?.guest_name_font_family));
    const scopedId = getScopedEventId(opt.eventId, effectiveScope);
    try {
      localStorage.setItem(getUserStorageKey('wedding_last_active_preset_id', effectiveScope), opt.templateId);
      localStorage.setItem(getUserStorageKey('wedding_last_active_template_id', effectiveScope), scopedId);
      localStorage.setItem(getUserStorageKey('wedding_last_template_type', effectiveScope), opt.category);
    } catch {}
    const scopedEventData: WeddingEvent = {
      ...(opt.event as WeddingEvent),
      id: scopedId,
      templateId: (opt.event as WeddingEvent)?.templateId || opt.templateId,
      eventType: opt.category,
      ...(effectiveScope !== 'guest_public' ? { ownerId: effectiveScope } : {}),
      ...(!isInvalidCoverValue(opt.coverImage)
        ? {
            image: opt.coverImage,
            cover_image: opt.coverImage,
            config: {
              ...((opt.event as WeddingEvent)?.config || {}),
              image: opt.coverImage,
            } as WeddingEvent['config'],
          }
        : {}),
      updatedAt: opt.event?.updatedAt || new Date().toISOString(),
    };
    if (onSelectTemplate) {
      const saveResult = onSelectTemplate(scopedEventData, opt.category);
      if (saveResult && typeof (saveResult as Promise<unknown>).then === 'function') {
        const trackedPromise = Promise.resolve(saveResult).finally(() => {
          if (pendingTemplateSaveRef.current === trackedPromise) {
            pendingTemplateSaveRef.current = null;
          }
        });
        pendingTemplateSaveRef.current = trackedPromise;
      }
    } else if (onSelectCategory) {
      onSelectCategory(opt.category);
    }
  };

  const [batchGuests, setBatchGuests] = useState<string[]>([
    'លោក សុខ រតនៈវិសាល និងភរិយា',
    'ឯកឧត្តម និងលោកជំទាវ',
    'លោក ចាន់ វិសាល និងក្រុមគ្រួសារ',
  ]);
  const [newBatchName, setNewBatchName] = useState('');
  const [copiedGuestKey, setCopiedGuestKey] = useState<string | null>(null);
  const [copyingGuestKey, setCopyingGuestKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [allDbGuests, setAllDbGuests] = useState<GuestPreset[]>([]);

  const normalizedTargetGuest = decodeKhmerQueryValue(targetGuest);
  const currentShareGuest = normalizedTargetGuest || 'Your Name';
  const displayShareGuest =
    currentShareGuest !== 'Your Name'
      ? currentShareGuest
      : language === 'kh'
      ? 'ភ្ញៀវកិត្តិយស'
      : 'Honored Guest';

  // Information retrieval from the selected template in All Templates
  const curStrippedId = fallbackCurrentEvent?.id ? stripScopedEventId(fallbackCurrentEvent.id) : '';
  const selStrippedId = selectedTemplate.eventId ? stripScopedEventId(selectedTemplate.eventId) : '';
  const curIsModern = fallbackCurrentEvent ? isModernWeddingEvent(fallbackCurrentEvent) : false;
  const selIsModern = isModernWeddingEvent(
    selectedTemplate.event || {
      id: selectedTemplate.eventId,
      templateId: selectedTemplate.templateId,
      name: selectedTemplate.titleKh || selectedTemplate.titleEn,
    }
  );
  const isSameTemplateAsCurrent = Boolean(
    fallbackCurrentEvent &&
      curIsModern === selIsModern &&
      ((curStrippedId && selStrippedId && curStrippedId === selStrippedId) ||
        (fallbackCurrentEvent.templateId &&
          (fallbackCurrentEvent.templateId === selectedTemplate.templateId ||
            stripScopedEventId(fallbackCurrentEvent.templateId) === selStrippedId)))
  );
  const rawActiveEventId =
    isSameTemplateAsCurrent && fallbackCurrentEvent?.id
      ? fallbackCurrentEvent.id
      : selectedTemplate.eventId;
  const activeEventId =
    effectiveScope !== 'guest_public'
      ? getScopedEventId(rawActiveEventId, effectiveScope)
      : rawActiveEventId;

  useEffect(() => {
    let isMounted = true;
    const loadDbGuests = () => {
      fetchGuestsFromFirebase(effectiveScope, activeEventId, selectedCategory).then((list) => {
        if (isMounted) {
          setAllDbGuests(Array.isArray(list) ? list : []);
        }
      });
    };

    if (isOpen) {
      loadDbGuests();
    }

    const handleGuestsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ ownerId?: string; eventId?: string; guests?: GuestPreset[] }>).detail;
      if (detail?.ownerId && detail.ownerId !== effectiveScope) return;
      if (detail?.eventId && detail.eventId !== activeEventId) return;
      if (Array.isArray(detail?.guests)) {
        if (isMounted) setAllDbGuests(detail.guests);
        return;
      }
      loadDbGuests();
    };

    window.addEventListener('wedding:guests-updated', handleGuestsUpdated);
    return () => {
      isMounted = false;
      window.removeEventListener('wedding:guests-updated', handleGuestsUpdated);
    };
  }, [isOpen, effectiveScope, activeEventId, selectedCategory]);

  // Retrieve full event information from the selected All Templates entry (prioritizing Main Couple Portrait)
  const fallbackCategoryCover = getCategoryCoverImage(
    selectedTemplate.templateId === 'preset-modern-wedding' ||
      String(selectedTemplate.eventId || '').toLowerCase().includes('modern')
      ? 'preset-modern-wedding'
      : selectedCategory
  );
  const liveCurrentPortrait =
    isSameTemplateAsCurrent && fallbackCurrentEvent
      ? (!isInvalidCoverValue(fallbackCurrentEvent.image) ? fallbackCurrentEvent.image : undefined) ||
        (!isInvalidCoverValue(currentEvent?.config?.image) ? currentEvent?.config?.image : undefined) ||
        (!isInvalidCoverValue(fallbackCurrentEvent.cover_image) ? fallbackCurrentEvent.cover_image : undefined) ||
        (!isInvalidCoverValue(coverImage) ? coverImage : undefined)
      : undefined;
  const mainCouplePortrait =
    liveCurrentPortrait ||
    (!isInvalidCoverValue(selectedEventData?.image) ? selectedEventData?.image : undefined) ||
    (!isInvalidCoverValue(selectedEventData?.config?.image) ? selectedEventData?.config?.image : undefined) ||
    (!isInvalidCoverValue(selectedEventData?.cover_image) ? selectedEventData?.cover_image : undefined) ||
    selectedTemplate.coverImage;
  const effectiveCoverImage = !isInvalidCoverValue(mainCouplePortrait)
    ? mainCouplePortrait
    : fallbackCategoryCover;

  const runtimeVercelOrigin = getPreferredVercelOrigin();
  const isDevOrLocalHost =
    typeof window !== 'undefined' &&
    Boolean(
      window.location?.origin &&
        (window.location.origin.includes('ais-dev-') ||
          window.location.origin.includes('localhost') ||
          window.location.origin.includes('127.0.0.1'))
    );
  const liveAppOrigin = (() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      const winOrigin = window.location.origin;
      if (
        !winOrigin.includes('localhost') &&
        !winOrigin.includes('127.0.0.1') &&
        !winOrigin.includes('ais-dev-')
      ) {
        return winOrigin;
      }
    }
    return '';
  })();
  const canSwitchToLiveOrigin = Boolean(liveAppOrigin && liveAppOrigin !== runtimeVercelOrigin);
  const [isLiveOriginReachable, setIsLiveOriginReachable] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !liveAppOrigin) return false;
    return window.location.origin === liveAppOrigin;
  });

  useEffect(() => {
    if (!isOpen || !canSwitchToLiveOrigin || !liveAppOrigin) {
      setIsLiveOriginReachable(false);
      return;
    }
    if (typeof window !== 'undefined' && window.location.origin === liveAppOrigin) {
      setIsLiveOriginReachable(true);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    fetch(`${liveAppOrigin}/api/health`, { method: 'GET', signal: controller.signal })
      .then((res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!cancelled) {
          setIsLiveOriginReachable(res.ok && contentType.includes('application/json'));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsLiveOriginReachable(false);
        }
      })
      .finally(() => {
        clearTimeout(timer);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, canSwitchToLiveOrigin, liveAppOrigin]);

  const [shareDomainMode, setShareDomainMode] = useState<'auto' | 'preview' | 'vercel'>('auto');
  const defaultAutoDomain =
    !isDevOrLocalHost && isLiveOriginReachable && Boolean(liveAppOrigin)
      ? 'preview'
      : getDefaultShareDomain();
  const resolvedShareDomain: 'preview' | 'vercel' =
    shareDomainMode === 'vercel'
      ? 'vercel'
      : shareDomainMode === 'preview' && isLiveOriginReachable && Boolean(liveAppOrigin)
      ? 'preview'
      : defaultAutoDomain;
  const selectedDomainOrigin =
    resolvedShareDomain === 'preview' && liveAppOrigin ? liveAppOrigin : runtimeVercelOrigin;
  const targetShareLang = 'kh';

  const fullUrl = getPublicShareUrl(currentShareGuest, activeEventId, selectedCategory, {
    customOrigin: selectedDomainOrigin,
    lang: targetShareLang,
    ownerId: effectiveScope,
    khFont: selectedKhmerFontSlug,
  });

  const cachedShortUrl = getCachedShortUrl(fullUrl, selectedDomainOrigin);
  const resolvedShortUrl =
    shortUrlState &&
    shortUrlState.targetUrl === fullUrl &&
    shortUrlState.shortUrl !== fullUrl &&
    /\/s\/[a-zA-Z0-9_-]+(?:\?|$)/.test(shortUrlState.shortUrl)
      ? shortUrlState.shortUrl
      : '';
  const shortUrl = resolvedShortUrl || cachedShortUrl || '';

  // Persist short URL in background immediately whenever fullUrl changes
  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    const reqSeq = ++shortenSeqRef.current;

    if (cachedShortUrl) {
      setShortUrlState({ targetUrl: fullUrl, shortUrl: cachedShortUrl });
      setLoadingShort(false);
      return;
    }

    setLoadingShort(false);
    shortenUrl(fullUrl, selectedDomainOrigin)
      .then((res) => {
        if (isMounted && reqSeq === shortenSeqRef.current && res) {
          setShortUrlState({ targetUrl: fullUrl, shortUrl: res });
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isOpen, fullUrl, selectedDomainOrigin, cachedShortUrl]);

  const activeShareLink = shortUrl || fullUrl;

  const lastFlushedSigRef = useRef<string>('');
  const activeFlushPromiseRef = useRef<Promise<void> | null>(null);
  const [flushedUpdatedAtMap, setFlushedUpdatedAtMap] = useState<Record<string, string>>({});

  const flushActiveInvitationToCloud = async (force: boolean = false): Promise<void> => {
    if (!force) {
      if (!isCloudSyncedRef.current) {
        return Promise.resolve();
      }
      if (!selectedTemplate.hasSavedData && !isSameTemplateAsCurrent) {
        return Promise.resolve();
      }
    }
    const cleanCover = !isInvalidCoverValue(effectiveCoverImage) ? effectiveCoverImage : '';
    const flushSig = `${effectiveScope}|${activeEventId}|${selectedCategory}|${cleanCover}|${selectedKhmerFontSlug}`;
    if (!force && lastFlushedSigRef.current === flushSig) {
      return activeFlushPromiseRef.current || Promise.resolve();
    }
    if (force && activeFlushPromiseRef.current && lastFlushedSigRef.current === flushSig) {
      return activeFlushPromiseRef.current;
    }
    lastFlushedSigRef.current = flushSig;

    const work = (async () => {
      if (pendingTemplateSaveRef.current) {
        try {
          await pendingTemplateSaveRef.current;
        } catch {
          // continue with latest active template payload
        }
      }
      const coverChanged =
        Boolean(cleanCover) &&
        cleanCover !== (selectedEventData?.image || selectedEventData?.cover_image || selectedEventData?.config?.image || '');
      const existingUpdatedAt =
        selectedEventData?.updatedAt ||
        (isSameTemplateAsCurrent ? (fallbackCurrentEvent as WeddingEvent | null)?.updatedAt : undefined);
      const nowIso =
        coverChanged || !existingUpdatedAt
          ? new Date().toISOString()
          : existingUpdatedAt;
      const baseEvent = {
        ...((selectedEventData || {}) as WeddingEvent),
        ...(isSameTemplateAsCurrent && fallbackCurrentEvent ? (fallbackCurrentEvent as WeddingEvent) : {}),
      } as WeddingEvent;
      const updatedConfig = {
        ...(baseEvent.config || {}),
        guest_name_font_family: activeKhmerFontFamily,
        ...(cleanCover ? { image: cleanCover } : {}),
      } as WeddingEvent['config'];
      const payload: WeddingEvent = {
        ...baseEvent,
        id: activeEventId,
        templateId: baseEvent.templateId || selectedTemplate.templateId,
        eventType: selectedCategory,
        ...(effectiveScope && effectiveScope !== 'guest_public' ? { ownerId: effectiveScope } : {}),
        ...(cleanCover ? { image: cleanCover, cover_image: cleanCover } : {}),
        config: updatedConfig,
        updatedAt: nowIso,
      };
      try {
        const serialized = JSON.stringify(payload);
        const strippedId = stripScopedEventId(activeEventId);
        localStorage.setItem(getUserStorageKey(`wedding_template_saved_${activeEventId}`, effectiveScope), serialized);
        if (strippedId) {
          localStorage.setItem(getUserStorageKey(`wedding_template_saved_${strippedId}`, effectiveScope), serialized);
        }
        if (selectedTemplate.templateId) {
          localStorage.setItem(
            getUserStorageKey(`wedding_template_saved_${selectedTemplate.templateId}`, effectiveScope),
            serialized
          );
        }
        localStorage.setItem(
          getUserStorageKey(`wedding_template_type_${selectedCategory}`, effectiveScope),
          serialized
        );
        if (isSameTemplateAsCurrent) {
          localStorage.setItem(getUserStorageKey('wedding_custom_event_data', effectiveScope), serialized);
        }
      } catch {
        // ignore storage quota errors
      }
      setFlushedUpdatedAtMap((prev) => (prev[activeEventId] === nowIso ? prev : { ...prev, [activeEventId]: nowIso }));
      try {
        const res = await saveEventReliable(payload, { skipRestApi: false, writeTimeoutMs: 7000 });
        if (!res.firestoreOk && !res.serverOk && lastFlushedSigRef.current === flushSig) {
          lastFlushedSigRef.current = '';
        }
      } catch {
        if (lastFlushedSigRef.current === flushSig) {
          lastFlushedSigRef.current = '';
        }
      }
    })().finally(() => {
      if (activeFlushPromiseRef.current === work) {
        activeFlushPromiseRef.current = null;
      }
    });

    activeFlushPromiseRef.current = work;
    return work;
  };

  useEffect(() => {
    if (!isOpen) {
      lastFlushedSigRef.current = '';
      return;
    }
    void flushActiveInvitationToCloud(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, effectiveScope, activeEventId, selectedCategory, effectiveCoverImage, selectedKhmerFontSlug, cloudSyncVersion]);

  const resolveFreshShareLink = async (
    targetUrl: string = fullUrl,
    originToUse: string = selectedDomainOrigin
  ): Promise<string> => {
    void flushActiveInvitationToCloud(true).catch(() => {});

    const cached = getCachedShortUrl(targetUrl, originToUse);
    if (cached && /\/s\/[a-zA-Z0-9_-]+(?:\?|$)/.test(cached)) {
      if (targetUrl === fullUrl) {
        setShortUrlState({ targetUrl: fullUrl, shortUrl: cached });
      }
      return cached;
    }

    const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
      ]);

    const resolvedShort = await withTimeout(
      shortenUrl(targetUrl, originToUse).catch(() => ''),
      3200,
      ''
    );

    const latestCached = getCachedShortUrl(targetUrl, originToUse);
    const validShort =
      resolvedShort && /\/s\/[a-zA-Z0-9_-]+(?:\?|$)/.test(resolvedShort)
        ? resolvedShort
        : latestCached;

    if (validShort && targetUrl === fullUrl) {
      setShortUrlState({ targetUrl: fullUrl, shortUrl: validShort });
    }

    return validShort || targetUrl;
  };

  const copyTextSync = (text: string): boolean => {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.setAttribute('readonly', '');
      textArea.style.position = 'fixed';
      textArea.style.top = '0';
      textArea.style.left = '-9999px';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.focus({ preventScroll: true });
      textArea.select();
      textArea.setSelectionRange(0, text.length);
      const copied = document.execCommand('copy');
      document.body.removeChild(textArea);
      return Boolean(copied);
    } catch (e) {
      console.error('Sync clipboard copy failed', e);
      return false;
    }
  };

  const copyTextReliably = async (text: string): Promise<boolean> => {
    if (copyTextSync(text)) {
      return true;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        return copyTextSync(text);
      }
    }
    return false;
  };

  const showCopyToast = (message: string) => {
    setCopyToast(message);
    setTimeout(() => {
      setCopyToast((prev) => (prev === message ? null : prev));
    }, 2500);
  };

  // Unified Copy Link feature with exact guest name and toast confirmation
  const handleCopyLink = (customUrl?: string, guestLabel?: string) => {
    const linkToCopy = customUrl || activeShareLink || fullUrl;
    if (!linkToCopy) return;
    const toastGuestName = (guestLabel || '').trim() || displayShareGuest;
    const toastMsg =
      language === 'kh'
        ? `បានចម្លងតំណភ្ជាប់សំបុត្រសម្រាប់ ${toastGuestName}!`
        : `Copied invitation link for ${toastGuestName}!`;

    if (copyTextSync(linkToCopy)) {
      showCopyToast(toastMsg);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(linkToCopy)
        .then(() => showCopyToast(toastMsg))
        .catch(() => {
          if (copyTextSync(linkToCopy)) {
            showCopyToast(toastMsg);
          }
        });
    }
  };

  // Selected event names for display in header/messages
  const selectedGroom = (selectedEventData?.groom || '').trim();
  const selectedBride = (selectedEventData?.bride || '').trim();
  const selectedSinglePerson = Boolean(selectedEventData?.singlePerson || selectedCategory === 'birthday');

  const displayHeaderKh = (() => {
    if (selectedEventData?.name) return selectedEventData.name;
    if (selectedCategory === 'birthday') {
      return selectedGroom ? `ពិធីខួបកំណើត ${selectedGroom}` : 'ពិធីខួបកំណើត';
    }
    if (selectedCategory === 'housewarming') {
      return selectedGroom ? `ពិធីឡើងគេហដ្ឋានថ្មី ${selectedGroom}` : 'ពិធីឡើងគេហដ្ឋានថ្មី';
    }
    if (selectedCategory === 'engagement') {
      return selectedGroom && selectedBride
        ? `ពិធីភ្ជាប់ពាក្យ ${selectedGroom} & ${selectedBride}`
        : 'ពិធីភ្ជាប់ពាក្យ';
    }
    if (selectedCategory === 'anniversary') {
      return selectedGroom && selectedBride
        ? `ខួបអាពាហ៍ពិពាហ៍ ${selectedGroom} & ${selectedBride}`
        : 'ពិធីខួបអាពាហ៍ពិពាហ៍';
    }
    return selectedGroom && selectedBride
      ? `អាពាហ៍ពិពាហ៍ ${selectedGroom} & ${selectedBride}`
      : selectedTemplate.titleKh;
  })();

  const displayHeaderEn = selectedTemplate.isCustom
    ? (selectedEventData?.name || selectedTemplate.titleEn)
    : selectedTemplate.titleEn;

  const celebrationCelebrants = (() => {
    if (selectedCategory === 'birthday') {
      return `🎂 ${selectedGroom || displayHeaderKh}`;
    }
    if (selectedCategory === 'housewarming') {
      return selectedBride && selectedGroom
        ? `🏡 ${selectedGroom} & ${selectedBride}`
        : `🏡 ${selectedGroom || displayHeaderKh}`;
    }
    if (selectedCategory === 'engagement') {
      return `💍 ${selectedGroom} & 👰 ${selectedBride}`;
    }
    if (selectedCategory === 'anniversary') {
      return `👑 ${selectedGroom} & ${selectedBride}`;
    }
    if (selectedSinglePerson) {
      return `🎉 ${selectedGroom || displayHeaderKh}`;
    }
    return `🤵 ${selectedGroom} & 👰 ${selectedBride}`;
  })();

  const effectiveDate = language === 'kh' ? selectedTemplate.dateKh : selectedTemplate.dateEn;
  const effectiveLocation = language === 'kh' ? selectedTemplate.locationKh : selectedTemplate.locationEn;

  // Sync browser <title> and Open Graph <meta> tags dynamically with the chosen template to share
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const origin =
      selectedDomainOrigin ||
      (typeof window !== 'undefined' &&
      window.location.origin &&
      !window.location.origin.includes('localhost') &&
      !window.location.origin.includes('127.0.0.1') &&
      !window.location.origin.includes('ais-dev-') &&
      !window.location.origin.includes('ais-pre-')
        ? window.location.origin
        : runtimeVercelOrigin);

    const meta = buildInvitationMeta({
      event: {
        ...selectedEventData,
        id: activeEventId,
        templateId: selectedEventData?.templateId || selectedTemplate.templateId,
        ownerId: effectiveScope !== 'guest_public' ? effectiveScope : selectedEventData?.ownerId,
        eventType: selectedCategory,
        image: effectiveCoverImage,
        cover_image: effectiveCoverImage,
        updatedAt: flushedUpdatedAtMap[activeEventId] || selectedEventData?.updatedAt,
        config: {
          ...(selectedEventData?.config || {}),
          image: effectiveCoverImage,
        },
      },
      guestName: currentShareGuest,
      queryType: selectedCategory,
      eventId: activeEventId,
      origin,
      pageUrl: fullUrl,
    });

    document.title = meta.title;
    const updateMetaTag = (attr: string, key: string, content: string) => {
      if (!content) return;
      let tag = document.querySelector(`meta[${attr}="${key}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    updateMetaTag('name', 'description', meta.description);
    updateMetaTag('property', 'og:title', meta.title);
    updateMetaTag('property', 'og:description', meta.description);
    updateMetaTag('property', 'og:image', meta.image);
    updateMetaTag('property', 'og:url', meta.url);
    updateMetaTag('name', 'twitter:title', meta.title);
    updateMetaTag('name', 'twitter:description', meta.description);
    updateMetaTag('name', 'twitter:image', meta.image);
  }, [
    isOpen,
    selectedTemplate,
    selectedCategory,
    selectedEventData,
    activeEventId,
    effectiveScope,
    effectiveCoverImage,
    currentShareGuest,
    fullUrl,
    flushedUpdatedAtMap,
    selectedDomainOrigin,
  ]);

  const buildShareMessage = (linkToUse: string) => {
    if (language === 'kh') {
      return `💌 ${displayHeaderKh}

សូមគោរពអញ្ជើញ៖ ${displayShareGuest}
ចូលរួមជាអធិបតី និងជាភ្ញៀវកិត្តិយសក្នុងកម្មវិធីរបស់យើងខ្ញុំ៖
${celebrationCelebrants}

📅 កាលបរិច្ឆេទ៖ ${effectiveDate}
📍 ទីតាំង៖ ${effectiveLocation}

👉 សូមចុចតំណភ្ជាប់ខាងក្រោមដើម្បីបើកសំបុត្រអញ្ជើញ៖
${linkToUse}

វត្តមានដ៏ឧត្តុង្គឧត្តមរបស់លោកអ្នក ជាកិត្តិយសដ៏ធំធេងសម្រាប់ក្រុមគ្រួសារយើងខ្ញុំ! 🙏✨`;
    }

    return `💌 ${displayHeaderEn}

Cordially Invited: ${displayShareGuest}
To celebrate with us:
${celebrationCelebrants}

📅 Date: ${effectiveDate}
📍 Venue: ${effectiveLocation}

👉 Click the link below to open your personalized invitation:
${linkToUse}

Your presence will make our day truly special! 🙏✨`;
  };

  const activeMessage = buildShareMessage(activeShareLink);

  const handleCopyOnlyShortLink = async () => {
    if (copyingAction) return;
    const immediateLink = shortUrl || getCachedShortUrl(fullUrl, selectedDomainOrigin) || fullUrl;
    const syncCopied = copyTextSync(immediateLink);

    if (shortUrl || getCachedShortUrl(fullUrl, selectedDomainOrigin)) {
      void flushActiveInvitationToCloud(true).catch(() => {});
      const ok = syncCopied || (await copyTextReliably(immediateLink));
      if (ok) {
        showCopyToast(
          language === 'kh'
            ? `បានចម្លងតំណភ្ជាប់សំបុត្រសម្រាប់ ${displayShareGuest}!`
            : `Copied invitation link for ${displayShareGuest}!`
        );
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      }
      return;
    }

    setCopyingAction('link');
    try {
      const finalLink = await resolveFreshShareLink(fullUrl, selectedDomainOrigin);
      const copied = finalLink !== immediateLink ? await copyTextReliably(finalLink) : syncCopied;
      if (copied || syncCopied) {
        showCopyToast(
          language === 'kh'
            ? `បានចម្លងតំណភ្ជាប់សំបុត្រសម្រាប់ ${displayShareGuest}!`
            : `Copied invitation link for ${displayShareGuest}!`
        );
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } finally {
      setCopyingAction(null);
    }
  };

  const handleCopyMessage = async () => {
    if (copyingAction) return;
    const cachedLink = shortUrl || getCachedShortUrl(fullUrl, selectedDomainOrigin);
    const immediateLink = cachedLink || fullUrl;
    const immediateMessage = buildShareMessage(immediateLink);
    const syncCopied = copyTextSync(immediateMessage);

    if (cachedLink) {
      void flushActiveInvitationToCloud(true).catch(() => {});
      const ok = syncCopied || (await copyTextReliably(immediateMessage));
      if (ok) {
        setCopiedMessage(true);
        showCopyToast(
          language === 'kh'
            ? `បានចម្លងសារអញ្ជើញ និងលីងសម្រាប់ ${displayShareGuest}!`
            : `Copied invitation message & link for ${displayShareGuest}!`
        );
        setTimeout(() => {
          setCopiedMessage(false);
        }, 2500);
      }
      return;
    }

    setCopyingAction('message');
    try {
      const finalLink = await resolveFreshShareLink(fullUrl, selectedDomainOrigin);
      const finalMessage = buildShareMessage(finalLink);
      const copied = finalMessage !== immediateMessage ? await copyTextReliably(finalMessage) : syncCopied;
      if (copied || syncCopied) {
        setCopiedMessage(true);
        showCopyToast(
          language === 'kh'
            ? `បានចម្លងសារអញ្ជើញ និងលីងសម្រាប់ ${displayShareGuest}!`
            : `Copied invitation message & link for ${displayShareGuest}!`
        );
        setTimeout(() => {
          setCopiedMessage(false);
        }, 2500);
      }
    } finally {
      setCopyingAction(null);
    }
  };

  const openPendingAwareLink = (_e: React.MouseEvent<HTMLAnchorElement>, _targetUrl: string) => {
    // Ensure latest Main Couple Portrait & template metadata are flushed while opening link
    void shortenUrl(fullUrl, selectedDomainOrigin);
    void flushActiveInvitationToCloud(true);
  };

  const buildTelegramCaption = () => {
    if (language === 'kh') {
      return `💌 ${displayHeaderKh}\n\nសូមគោរពអញ្ជើញ៖ ${displayShareGuest}\nចូលរួមជាអធិបតី និងជាភ្ញៀវកិត្តិយសក្នុងកម្មវិធីរបស់យើងខ្ញុំ៖\n${celebrationCelebrants.replace(/\*/g, '')}\n\n📅 កាលបរិច្ឆេទ៖ ${effectiveDate}\n📍 ទីតាំង៖ ${effectiveLocation}`;
    }
    return `💌 ${displayHeaderEn}\n\nCordially Invited: ${displayShareGuest}\n${celebrationCelebrants.replace(/\*/g, '')}\n\n📅 Date: ${effectiveDate}\n📍 Venue: ${effectiveLocation}`;
  };

  const shareTelegram = () => {
    const caption = buildTelegramCaption();
    const linkToUse = shortUrl || getInstantShareUrl(fullUrl, selectedDomainOrigin) || fullUrl;
    void shortenUrl(fullUrl, selectedDomainOrigin);
    void flushActiveInvitationToCloud(true);
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(linkToUse)}&text=${encodeURIComponent(caption)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const shareFacebook = () => {
    const linkToUse = shortUrl || getInstantShareUrl(fullUrl, selectedDomainOrigin) || fullUrl;
    void shortenUrl(fullUrl, selectedDomainOrigin);
    void flushActiveInvitationToCloud(true);
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(linkToUse)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const shareWhatsApp = () => {
    const linkToUse = shortUrl || getInstantShareUrl(fullUrl, selectedDomainOrigin) || fullUrl;
    void shortenUrl(fullUrl, selectedDomainOrigin);
    void flushActiveInvitationToCloud(true);
    const resolvedMessage = buildShareMessage(linkToUse);
    window.open(`https://wa.me/?text=${encodeURIComponent(resolvedMessage)}`, '_blank', 'noopener,noreferrer');
  };

  const handleAddBatchGuest = (e: FormEvent) => {
    e.preventDefault();
    if (newBatchName.trim()) {
      setBatchGuests([...batchGuests, newBatchName.trim()]);
      setNewBatchName('');
    }
  };

  const handleRemoveBatchGuest = (index: number) => {
    setBatchGuests(batchGuests.filter((_, i) => i !== index));
  };

  const handleCopyBatchGuestLink = async (name: string) => {
    const cleanName = name.trim();
    if (!cleanName || copyingGuestKey === cleanName) return;
    const url = getPublicShareUrl(cleanName, activeEventId, selectedCategory, {
      customOrigin: selectedDomainOrigin,
      lang: targetShareLang,
      ownerId: effectiveScope,
      khFont: selectedKhmerFontSlug,
    });
    const immediateUrl = getCachedShortUrl(url, selectedDomainOrigin) || url;
    const syncCopied = copyTextSync(immediateUrl);

    setCopyingGuestKey(cleanName);
    try {
      const finalUrl = await resolveFreshShareLink(url, selectedDomainOrigin);
      const copied = finalUrl !== immediateUrl || !syncCopied ? await copyTextReliably(finalUrl) : syncCopied;
      if (copied || syncCopied) {
        showCopyToast(
          language === 'kh'
            ? `បានចម្លងតំណភ្ជាប់សំបុត្រសម្រាប់ ${cleanName}!`
            : `Copied invitation link for ${cleanName}!`
        );
        setCopiedGuestKey(cleanName);
        setTimeout(() => {
          setCopiedGuestKey((prev) => (prev === cleanName ? null : prev));
        }, 2000);
      }
    } finally {
      setCopyingGuestKey((prev) => (prev === cleanName ? null : prev));
    }
  };

  // QR code encoding data: uses standard high-contrast black on white
  const activeQrData = qrMode === 'short' && shortUrl ? shortUrl : fullUrl;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(
    activeQrData
  )}&margin=12&bgcolor=ffffff&color=000000`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={onClose}
        >
          {/* Target Modal Box with Refined High-Contrast Luxury Theme */}
          <motion.div
            initial={{ scale: 0.94, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.94, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            style={{ width: '480px', maxWidth: '100%' }}
            className={`relative w-full max-w-[480px] ${
              isLight
                ? 'bg-white border-amber-500/40 text-neutral-900 shadow-[0_10px_40px_rgba(245,158,11,0.15)]'
                : 'bg-black border-amber-500/50 text-white shadow-[0_0_50px_rgba(245,158,11,0.18)]'
            } border rounded-3xl p-5 sm:p-6 text-left max-h-[90vh] flex flex-col`}
          >
            {/* Copy Toast Alert */}
            {copyToast && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-3 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white font-khmer text-xs font-semibold px-4 py-1.5 rounded-full shadow-lg flex items-center gap-2 border border-emerald-400 pointer-events-none"
              >
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>{copyToast}</span>
              </motion.div>
            )}

            {/* Close Button */}
            <button
              onClick={onClose}
              className={`absolute top-4 right-4 p-2 rounded-full ${
                isLight
                  ? 'text-neutral-500 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200'
                  : 'text-neutral-400 hover:text-white bg-white/5 hover:bg-white/10'
              } transition-colors`}
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className={`text-center pb-3 border-b ${isLight ? 'border-amber-500/30' : 'border-amber-500/20'} shrink-0`}>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-600/20 border border-amber-400/50 text-amber-500 flex items-center justify-center mx-auto mb-2 shadow-inner">
                <Share2 className="w-5 h-5" />
              </div>
              <h3 className={`text-base sm:text-lg font-moul ${isLight ? 'text-amber-900' : 'text-amber-200'}`}>
                {language === 'kh' ? 'ចែករំលែកសំបុត្រអញ្ជើញ (Send Invitation)' : 'Share Invitation'}
              </h3>
              <p className={`text-xs ${isLight ? 'text-amber-800/80' : 'text-amber-300/80'} font-khmer mt-0.5`}>
                {language === 'kh'
                  ? 'បង្កើតលីងដាក់ឈ្មោះភ្ញៀវផ្ទាល់ខ្លួន និង QR Code ដំណើរការជាសាធារណៈ ១០០%'
                  : 'Generate personalized 100% public guest links & scannable QR Code'}
              </p>
            </div>

            {/* Selected Digital Invitation Template Selector */}
            <div className="pt-2.5 pb-1 shrink-0" data-testid="share-all-templates-selector">
              <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
                <span className={`text-[11px] font-khmer font-medium ${isLight ? 'text-amber-900/80' : 'text-amber-300/80'}`}>
                  {language === 'kh' ? 'ជ្រើសរើសប្រភេទធៀបឌីជីថលសម្រាប់ភ្ញៀវមើល (Choose Digital Invitation):' : 'Choose Digital Invitation Type:'}
                </span>
                <span className={`text-[10px] font-khmer px-2 py-0.5 rounded-full border truncate max-w-[195px] ${
                  isLight ? 'bg-amber-100/90 border-amber-300 text-amber-950 font-bold' : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                }`}>
                  {language === 'kh' ? selectedTemplate.titleKh : selectedTemplate.titleEn}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pr-0.5 max-h-28 overflow-y-auto">
                {allShareTemplates.map((tpl) => {
                  const isSelectedTpl = tpl.templateId === selectedTemplate.templateId;
                  const Icon =
                    tpl.category === 'engagement'
                      ? Sparkles
                      : tpl.category === 'housewarming'
                      ? Home
                      : tpl.category === 'birthday'
                      ? Cake
                      : tpl.category === 'anniversary'
                      ? Crown
                      : tpl.templateId === 'preset-modern-wedding'
                      ? Sparkles
                      : Heart;
                  return (
                    <button
                      key={tpl.templateId}
                      type="button"
                      data-template-id={tpl.templateId}
                      onClick={() => handleTemplateSelect(tpl)}
                      title={language === 'kh' ? tpl.titleKh : tpl.titleEn}
                      className={`flex items-center justify-between gap-1.5 py-1.5 px-2.5 rounded-xl text-[11px] font-khmer transition-all border cursor-pointer ${
                        isSelectedTpl
                          ? isLight
                            ? 'bg-amber-500 text-neutral-950 border-amber-600 font-bold shadow'
                            : 'bg-amber-500/30 text-amber-200 border-amber-400/90 font-bold shadow-sm'
                          : isLight
                          ? 'bg-white/90 hover:bg-amber-50 text-neutral-800 border-amber-200 font-medium'
                          : 'bg-black/50 hover:bg-amber-500/10 text-neutral-300 border-white/10 font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {tpl.coverImage ? (
                          <img
                            src={tpl.coverImage}
                            alt=""
                            className="w-5 h-5 rounded-md object-cover object-top shrink-0 border border-amber-400/40"
                          />
                        ) : (
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          {language === 'kh'
                            ? tpl.titleKh.replace(/\s*\([^)]*\)\s*/g, '').trim()
                            : tpl.titleEn}
                        </span>
                      </div>
                      {isSelectedTpl && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className={`flex items-center gap-1.5 p-1 ${isLight ? 'bg-amber-50/70 border-amber-300' : 'bg-black/50 border-amber-500/25'} rounded-xl border my-2.5 shrink-0`}>
              <button
                type="button"
                onClick={() => setActiveTab('single')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-khmer font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'single'
                    ? isLight
                      ? 'bg-amber-500 text-neutral-950 shadow font-bold'
                      : 'bg-amber-500/30 text-amber-200 border border-amber-400/50 shadow-sm'
                    : isLight
                    ? 'text-neutral-600 hover:text-neutral-900'
                    : 'text-neutral-400 hover:text-amber-200'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{language === 'kh' ? 'លីងផ្ទាល់ខ្លួន' : 'Personal Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('qrcode')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-khmer font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'qrcode'
                    ? isLight
                      ? 'bg-amber-500 text-neutral-950 shadow font-bold'
                      : 'bg-amber-500/30 text-amber-200 border border-amber-400/50 shadow-sm'
                    : isLight
                    ? 'text-neutral-600 hover:text-neutral-900'
                    : 'text-neutral-400 hover:text-amber-200'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{language === 'kh' ? 'កូដ QR Code' : 'QR Code'}</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('batch')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-khmer font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    activeTab === 'batch'
                      ? isLight
                        ? 'bg-amber-500 text-neutral-950 shadow font-bold'
                        : 'bg-amber-500/30 text-amber-200 border border-amber-400/50 shadow-sm'
                      : isLight
                      ? 'text-neutral-600 hover:text-neutral-900'
                      : 'text-neutral-400 hover:text-amber-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{language === 'kh' ? 'តារាងភ្ញៀវ' : 'Guest List'}</span>
                </button>
              )}
            </div>

            {/* Scrollable Content Body */}
            <div className="overflow-y-auto pr-1 space-y-4 flex-1">
              {/* TAB 1: Single Personalized Guest Link */}
              {activeTab === 'single' && (
                <div className="space-y-4">
                  {/* Guest Name Input Field & Quick Selector from Guest List */}
                  <div className={`p-3.5 rounded-2xl ${isLight ? 'bg-amber-50/50 border-amber-300/80' : 'bg-black/40 border-amber-500/30'} border space-y-2.5`}>
                    <div className="flex items-center justify-between">
                      <label className={`block text-xs font-semibold ${isLight ? 'text-amber-900' : 'text-amber-300'} font-khmer`}>
                        {language === 'kh' ? 'ឈ្មោះភ្ញៀវកិត្តិយស (Guest Name):' : 'Guest Name:'}
                      </label>
                      <span className={`text-[11px] ${isLight ? 'text-amber-700' : 'text-amber-400/80'} font-normal flex items-center gap-1`}>
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>{language === 'kh' ? 'នឹងបង្ហាញលើបន្ទះមាស' : 'Appears on Gold Plaque'}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={targetGuest}
                        onChange={(e) => {
                          const rawVal = e.target.value;
                          const nextVal = /%E1%(?:9E|9F)|%25E1/i.test(rawVal)
                            ? decodeKhmerQueryValue(rawVal)
                            : rawVal;
                          setTargetGuest(nextVal);
                          if (onUpdateGuestName) {
                            onUpdateGuestName(nextVal.trim() ? nextVal : 'Your Name');
                          }
                        }}
                        placeholder="ឧ. លោក សុខ រតនៈវិសាល និងភរិយា"
                        className={`flex-1 px-3.5 py-2.5 rounded-xl border font-khmer text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/20 ${
                          isLight
                            ? 'bg-white border-amber-300 text-neutral-900 placeholder:text-neutral-400 focus:border-amber-500'
                            : 'bg-black/60 border-amber-500/40 text-amber-100 placeholder:text-neutral-600 focus:border-amber-400'
                        }`}
                      />
                    </div>

                    {/* Quick Select from Saved Guests */}
                    {allDbGuests.length > 0 && (
                      <div className={`space-y-1.5 pt-1 border-t ${isLight ? 'border-amber-300/40' : 'border-amber-500/15'}`}>
                        <div className={`flex items-center justify-between text-[11px] ${isLight ? 'text-amber-800' : 'text-amber-400/80'} font-khmer`}>
                          <span>{language === 'kh' ? 'ជ្រើសរើសពីបញ្ជីភ្ញៀវ (Select Guest):' : 'Select from Guest List:'}</span>
                          <span className={`text-[10px] ${isLight ? 'text-neutral-600' : 'text-neutral-400'} font-mono`}>
                            {allDbGuests.length} {language === 'kh' ? 'នាក់' : 'guests'}
                          </span>
                        </div>
                        <select
                          value={allDbGuests.some(g => g.name === targetGuest) ? targetGuest : ''}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            if (nextVal) {
                              setTargetGuest(nextVal);
                              if (onUpdateGuestName) onUpdateGuestName(nextVal);
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-xl border font-khmer text-xs focus:outline-none ${
                            isLight
                              ? 'bg-white border-amber-300 text-neutral-900 focus:border-amber-500'
                              : 'bg-black/70 border-amber-500/30 text-amber-200 focus:border-amber-400'
                          }`}
                        >
                          <option value="" disabled>
                            {language === 'kh' ? '-- ចុចជ្រើសរើសឈ្មោះភ្ញៀវក្នុងបញ្ជី --' : '-- Choose guest from list --'}
                          </option>
                          {allDbGuests.map((g, idx) => (
                            <option key={g.id ? `${g.id}-${idx}` : `db-guest-${idx}`} value={g.name} className={isLight ? 'bg-white text-neutral-900' : 'bg-neutral-900 text-amber-100'}>
                              {g.name} ({g.categoryLabelKh || g.category})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Rich Invitation Preview Card with Cover Image and Link */}
                  <div className={`p-3.5 rounded-2xl border space-y-3 overflow-hidden transition-all duration-300 shadow-md hover:shadow-xl hover:border-amber-400/80 ${
                    isLight
                      ? 'bg-gradient-to-b from-amber-50/80 to-amber-100/40 border-amber-300'
                      : 'bg-gradient-to-b from-amber-950/40 via-black/70 to-black/90 border-amber-500/35'
                  }`}>
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <span className={`text-xs font-semibold ${isLight ? 'text-amber-900' : 'text-amber-300'} font-khmer flex items-center gap-1.5`}>
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 animate-pulse" />
                        <span>{language === 'kh' ? 'គំរូផ្ទាំងសំបុត្រ និងរូបភាពក្របសម្រាប់ភ្ញៀវមើល (Viewer Invitation Card):' : 'Viewer Invitation Card Preview:'}</span>
                      </span>
                      <div className="flex items-center gap-2">
                        {canSwitchToLiveOrigin && isLiveOriginReachable && (
                          <div className={`inline-flex items-center rounded-lg p-0.5 border text-[10px] font-khmer ${
                            isLight ? 'bg-white/90 border-amber-300' : 'bg-black/60 border-amber-500/30'
                          }`}>
                            <button
                              type="button"
                              onClick={() => setShareDomainMode('preview')}
                              className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                                resolvedShareDomain === 'preview'
                                  ? 'bg-amber-400 text-amber-950 font-bold'
                                  : isLight
                                  ? 'text-neutral-600 hover:text-neutral-900'
                                  : 'text-neutral-400 hover:text-amber-200'
                              }`}
                              title="Live preview origin (serves uploaded local portraits via /api/og-image)"
                            >
                              Live
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareDomainMode('vercel')}
                              className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                                resolvedShareDomain === 'vercel'
                                  ? 'bg-amber-400 text-amber-950 font-bold'
                                  : isLight
                                  ? 'text-neutral-600 hover:text-neutral-900'
                                  : 'text-neutral-400 hover:text-amber-200'
                              }`}
                              title="Vercel deployment origin"
                            >
                              Vercel
                            </button>
                          </div>
                        )}
                        <a
                          href={activeShareLink}
                          onClick={(e) => openPendingAwareLink(e, activeShareLink)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`text-[11px] ${isLight ? 'text-amber-800 hover:text-amber-950 font-semibold' : 'text-amber-400 hover:text-amber-200'} font-khmer flex items-center gap-1 hover:underline`}
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{language === 'kh' ? 'មើលសាកល្បង' : 'Preview'}</span>
                        </a>
                      </div>
                    </div>

                    {/* Visual Telegram/Facebook/Vercel Style Link Card with Main Couple Portrait */}
                    <div className={`rounded-xl overflow-hidden border ${isLight ? 'border-amber-300 bg-white shadow-md' : 'border-amber-500/30 bg-black/70 shadow-lg'} group transition-all duration-300`}>
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-neutral-900">
                        <img
                          key={effectiveCoverImage}
                          src={effectiveCoverImage}
                          alt="Main Couple Portrait Cover"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-[50%_22%] group-hover:scale-105 transition-transform duration-700"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            if (e.currentTarget.src !== fallbackCategoryCover) {
                              e.currentTarget.src = fallbackCategoryCover;
                            }
                          }}
                        />
                        {/* Top Source Badge: រូបថតគូស្នេហ៍ចម្បង (Main Couple Portrait) */}
                        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/50 text-[10px] font-khmer text-amber-200 shadow-sm truncate">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                            <span className="truncate">
                              {language === 'kh'
                                ? 'រូបថតគូស្នេហ៍ចម្បង (Main Couple Portrait)'
                                : 'Main Couple Portrait'}
                            </span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[9.5px] font-khmer text-amber-100 shrink-0">
                            {language === 'kh'
                              ? selectedTemplate.titleKh.replace(/\s*\([^)]*\)\s*/g, '').trim()
                              : selectedTemplate.titleEn}
                          </span>
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-3.5">
                          <span className="text-[10px] uppercase font-bold tracking-widest text-amber-300 drop-shadow flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                            {selectedCategory === 'engagement'
                              ? 'Digital Engagement Invitation'
                              : selectedCategory === 'housewarming'
                              ? 'Digital Housewarming Invitation'
                              : selectedCategory === 'birthday'
                              ? 'Digital Birthday Invitation'
                              : selectedCategory === 'anniversary'
                              ? 'Digital Anniversary Invitation'
                              : selectedTemplate.templateId === 'preset-modern-wedding'
                              ? 'Digital Modern Wedding Invitation'
                              : 'Digital Wedding Invitation'}
                          </span>
                          <h4
                            className="text-sm sm:text-base font-moul text-amber-100 drop-shadow-md leading-tight mt-1"
                            style={{ fontFamily: "'Moul', 'Moulpali', serif" }}
                          >
                            {displayHeaderKh}
                          </h4>
                          <p className="text-[11px] sm:text-xs font-khmer text-amber-200 drop-shadow mt-1 flex items-center flex-wrap gap-1.5">
                            <span>សូមគោរពអញ្ជើញ</span>
                            <span
                              className="font-bold text-amber-300 underline underline-offset-4 px-1.5 py-0.5 rounded bg-black/35 border border-amber-400/30"
                              style={{ fontFamily: activeKhmerFontFamily, lineHeight: 1.7 }}
                            >
                              {displayShareGuest}
                            </span>
                            <span className="text-[9.5px] px-1.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 font-mono">
                              KH Font: {activeKhmerFontOption.slug}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Pre-written Khmer Wedding Message Preview */}
                  <div className={`p-3.5 rounded-2xl ${isLight ? 'bg-amber-50/50 border-amber-300' : 'bg-black/50 border-amber-500/25'} border space-y-2.5`}>
                    {/* Khmer Font Selector for Guest Cover Invitation & Vercel Viewer Sharing */}
                    <div
                      className={`p-2.5 rounded-xl border space-y-2 ${
                        isLight
                          ? 'bg-white/90 border-amber-300 text-neutral-900'
                          : 'bg-black/65 border-amber-500/30 text-amber-100'
                      }`}
                    >
                      <div className="flex items-center justify-between flex-wrap gap-1.5">
                        <div
                          className={`text-[11px] font-bold font-khmer flex items-center gap-1.5 ${
                            isLight ? 'text-amber-950' : 'text-amber-300'
                          }`}
                        >
                          <Type className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>
                            {language === 'kh'
                              ? 'ម៉ូតអក្សរខ្មែរសម្រាប់ភ្ញៀវមើលលើ Cover Invitation (Khmer Font Style):'
                              : 'Khmer Font Style for Guest Cover Invitation:'}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                            isLight
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                              : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          }`}
                        >
                          ✓ Cover &amp; Link (&amp;font={selectedKhmerFontSlug})
                        </span>
                      </div>

                      <div className="flex items-center">
                        {/* Live Guest Name Khmer Font Preview Pill */}
                        <div
                          className={`w-full px-3 py-1.5 rounded-lg border text-center ${
                            isLight
                              ? 'bg-amber-100/70 border-amber-300 text-amber-950'
                              : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                          }`}
                          style={{
                            fontFamily: activeKhmerFontFamily,
                            fontSize: '13px',
                            lineHeight: 1.7,
                          }}
                          title={activeKhmerFontFamily}
                        >
                          {displayShareGuest}
                        </div>
                      </div>

                      {/* Quick Khmer Font Preset Chips (All 16 Khmer Fonts) */}
                      <div className="flex flex-wrap items-center gap-1.5 max-h-24 overflow-y-auto pr-0.5 pb-0.5">
                        {KHMER_SHARE_FONTS.map((f) => {
                          const isSelectedFont = f.slug === selectedKhmerFontSlug;
                          return (
                            <button
                              key={f.slug}
                              type="button"
                              onClick={() => handleSelectKhmerFont(f.slug)}
                              style={{ fontFamily: f.fontFamily }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] border whitespace-nowrap transition-all cursor-pointer shrink-0 flex items-center gap-1 ${
                                isSelectedFont
                                  ? isLight
                                    ? 'bg-amber-500 text-neutral-950 border-amber-600 font-bold shadow-xs ring-2 ring-amber-400/50'
                                    : 'bg-amber-500/35 text-amber-100 border-amber-400 font-bold shadow-xs ring-2 ring-amber-400/40'
                                  : isLight
                                  ? 'bg-white hover:bg-amber-50 text-neutral-700 border-amber-200'
                                  : 'bg-black/50 hover:bg-white/10 text-neutral-300 border-white/10'
                              }`}
                            >
                              {isSelectedFont && <Check className="w-3 h-3 shrink-0" />}
                              <span>{f.labelKh}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Header and Actions */}
                    <div className="space-y-2">
                      <span className={`text-xs font-semibold ${isLight ? 'text-amber-900' : 'text-amber-300'} font-khmer flex items-center gap-1.5`}>
                        <MailOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>{language === 'kh' ? 'សារអញ្ជើញភ្ជាប់ជាមួយលីង (Ready Message):' : 'Invitation Message with Link:'}</span>
                      </span>
                      <div className="grid grid-cols-2 gap-2 w-full">
                        <button
                          type="button"
                          onClick={handleCopyOnlyShortLink}
                          disabled={copyingAction === 'link'}
                          className={`w-full text-xs ${isLight ? 'text-amber-800 hover:text-amber-950 bg-white hover:bg-amber-50' : 'text-amber-300 hover:text-amber-100 bg-black/40 hover:bg-amber-500/15'} font-khmer font-semibold flex items-center justify-center gap-1.5 border border-amber-400/40 px-3 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-70`}
                        >
                          {copyingAction === 'link' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          ) : copiedLink ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{copiedLink ? (language === 'kh' ? 'បានចម្លងលីង!' : 'Copied Link!') : (language === 'kh' ? 'ចម្លងតែលីង' : 'Copy Link')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyMessage}
                          disabled={copyingAction === 'message'}
                          className={`w-full text-xs ${isLight ? 'text-amber-950 hover:text-amber-950 bg-amber-400/35 hover:bg-amber-400/50' : 'text-amber-200 hover:text-amber-100 bg-amber-500/20 hover:bg-amber-500/30'} font-khmer font-bold flex items-center justify-center gap-1.5 border border-amber-500/50 px-3 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-70`}
                        >
                          {copyingAction === 'message' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          ) : copiedMessage ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{copiedMessage ? (language === 'kh' ? 'បានចម្លងសារ!' : 'Copied!') : (language === 'kh' ? 'ចម្លងសារទាំងមូល' : 'Copy All')}</span>
                        </button>
                      </div>
                    </div>

                    {/* Pre-written Message Content Box */}
                    <div className={`p-2.5 rounded-xl border text-[11px] sm:text-xs font-khmer leading-relaxed whitespace-pre-line max-h-36 overflow-y-auto select-all ${
                      isLight
                        ? 'bg-white border-amber-200 text-neutral-800'
                        : 'bg-black/70 border-amber-500/20 text-neutral-300'
                    }`}>
                      {activeMessage}
                    </div>
                  </div>

                  {/* Direct Share Buttons */}
                  <div className="space-y-1.5">
                    <span className={`block text-xs font-semibold ${isLight ? 'text-amber-900' : 'text-amber-300'} font-khmer`}>
                      {language === 'kh' ? 'ផ្ញើទៅកាន់កម្មវិធីផ្សេងៗ (Share Directly):' : 'Share Directly:'}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={shareTelegram}
                        className={`py-2.5 px-3 rounded-xl border border-[#229ED9]/40 text-[#229ED9] ${isLight ? 'bg-sky-50 hover:bg-sky-100' : 'bg-black/20 hover:bg-black/30'} text-xs font-khmer font-bold flex items-center justify-center gap-1.5 transition-all`}
                      >
                        <Send className="w-4 h-4" />
                        <span>Telegram</span>
                      </button>
                      <button
                        type="button"
                        onClick={shareFacebook}
                        className={`py-2.5 px-3 rounded-xl border border-[#1877F2]/40 text-[#1877F2] ${isLight ? 'bg-blue-50 hover:bg-blue-100' : 'bg-black/20 hover:bg-black/30'} text-xs font-khmer font-bold flex items-center justify-center gap-1.5 transition-all`}
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Messenger</span>
                      </button>
                      <button
                        type="button"
                        onClick={shareWhatsApp}
                        className={`py-2.5 px-3 rounded-xl border border-[#25D366]/40 text-[#25D366] ${isLight ? 'bg-emerald-50 hover:bg-emerald-100' : 'bg-black/20 hover:bg-black/30'} text-xs font-khmer font-bold flex items-center justify-center gap-1.5 transition-all`}
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: QR Code Generator */}
              {activeTab === 'qrcode' && (
                <div className="text-center space-y-4 py-1">
                  {/* High Contrast QR Code Display Card */}
                  <div className="relative inline-block mx-auto p-4 rounded-3xl bg-white border-2 border-amber-400 shadow-[0_10px_35px_rgba(0,0,0,0.15)]">
                    <img
                      src={qrCodeUrl}
                      alt="Wedding Invitation QR Code"
                      className="w-52 h-52 block mx-auto rounded-lg"
                      loading="eager"
                    />
                    <div className="mt-2 pt-2 border-t border-neutral-200 flex items-center justify-center gap-1.5 text-neutral-800 text-[11px] font-khmer font-bold">
                      <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                      <span>{language === 'kh' ? 'ស្កេនជាមួយ Camera ទូរស័ព្ទ' : 'Scan with Phone Camera'}</span>
                    </div>
                  </div>

                  {/* Guest & Invitation Information */}
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl border border-amber-500/25 bg-amber-500/5 max-w-full">
                      <img
                        key={effectiveCoverImage}
                        src={effectiveCoverImage}
                        alt={displayHeaderKh}
                        className="w-6 h-6 rounded-md object-cover shrink-0 border border-amber-400/40"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          if (e.currentTarget.src !== fallbackCategoryCover) {
                            e.currentTarget.src = fallbackCategoryCover;
                          }
                        }}
                      />
                      <span className={`text-xs font-khmer font-semibold truncate ${isLight ? 'text-amber-900' : 'text-amber-200'}`}>
                        {language === 'kh' ? displayHeaderKh : displayHeaderEn}
                      </span>
                    </div>
                    <h4 className={`text-sm font-bold font-khmer ${isLight ? 'text-amber-900' : 'text-amber-200'}`}>
                      {language === 'kh' ? `សំបុត្រសម្រាប់៖ ${displayShareGuest}` : `Invitation for: ${displayShareGuest}`}
                    </h4>
                    <p className={`text-[11px] ${isLight ? 'text-amber-800' : 'text-amber-400/80'} font-khmer truncate max-w-sm mx-auto px-2 select-all`}>
                      {activeQrData}
                    </p>
                  </div>

                  {/* QR Link Type Selector */}
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQrMode('short')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-khmer transition-all border ${
                        qrMode === 'short'
                          ? isLight
                            ? 'bg-amber-500 border-amber-600 text-neutral-950 font-bold shadow-sm'
                            : 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                          : isLight
                          ? 'bg-neutral-100 border-neutral-300 text-neutral-600 hover:text-neutral-900'
                          : 'bg-black/40 border-white/10 text-neutral-400'
                      }`}
                    >
                      {language === 'kh' ? 'QR លីងខ្លី (ស្កេនលឿនបំផុត)' : 'Short Link QR (Fastest)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrMode('direct')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-khmer transition-all border ${
                        qrMode === 'direct'
                          ? isLight
                            ? 'bg-amber-500 border-amber-600 text-neutral-950 font-bold shadow-sm'
                            : 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                          : isLight
                          ? 'bg-neutral-100 border-neutral-300 text-neutral-600 hover:text-neutral-900'
                          : 'bg-black/40 border-white/10 text-neutral-400'
                      }`}
                    >
                      {language === 'kh' ? 'QR លីងផ្ទាល់' : 'Direct Link QR'}
                    </button>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-center gap-2.5 pt-1">
                    <a
                      href={activeQrData}
                      onClick={(e) => openPendingAwareLink(e, activeQrData)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`px-3.5 py-2 rounded-xl border text-xs font-khmer font-semibold flex items-center gap-1.5 transition-all ${
                        isLight
                          ? 'bg-amber-100 hover:bg-amber-200 border-amber-300 text-amber-900'
                          : 'bg-amber-400/20 hover:bg-amber-400/30 border-amber-400/50 text-amber-200'
                      }`}
                    >
                      <ExternalLink className="w-4 h-4 text-amber-500" />
                      <span>{language === 'kh' ? 'បើកសាកល្បង' : 'Test Open'}</span>
                    </a>
                    <a
                      href={qrCodeUrl}
                      download={`invitation-qr-${selectedCategory}-${currentShareGuest.replace(/\s+/g, '_')}.png`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-neutral-950 font-khmer font-bold text-xs flex items-center gap-1.5 shadow-md transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span>{language === 'kh' ? 'ទាញយក QR Code' : 'Download QR Code'}</span>
                    </a>
                  </div>
                </div>
              )}

              {/* TAB 3: Batch Guest Table */}
              {activeTab === 'batch' && (
                <div className="space-y-3.5">
                  {/* Search and Add Guest Bar */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-amber-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={language === 'kh' ? 'ស្វែងរកឈ្មោះភ្ញៀវក្នុងតារាង...' : 'Search guest in table...'}
                        className={`w-full pl-8 pr-3 py-2 rounded-xl border font-khmer text-xs focus:outline-none ${
                          isLight
                            ? 'bg-white border-amber-300 text-neutral-900 placeholder:text-neutral-400 focus:border-amber-500'
                            : 'bg-black/60 border-amber-500/30 text-amber-100 placeholder:text-neutral-500 focus:border-amber-400'
                        }`}
                      />
                    </div>

                    {/* Quick Add to Table */}
                    <form onSubmit={handleAddBatchGuest} className="flex gap-1.5 shrink-0">
                      <input
                        type="text"
                        value={newBatchName}
                        onChange={(e) => setNewBatchName(e.target.value)}
                        placeholder={language === 'kh' ? 'បញ្ចូលឈ្មោះថ្មី...' : 'New guest...'}
                        className={`w-36 sm:w-44 px-3 py-2 rounded-xl border font-khmer text-xs focus:outline-none ${
                          isLight
                            ? 'bg-white border-amber-300 text-neutral-900 placeholder:text-neutral-400 focus:border-amber-500'
                            : 'bg-black/60 border-amber-500/30 text-amber-100 placeholder:text-neutral-500 focus:border-amber-400'
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={!newBatchName.trim()}
                        className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 text-neutral-950 font-khmer font-bold text-xs flex items-center gap-1 shadow transition-all shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{language === 'kh' ? 'បន្ថែម' : 'Add'}</span>
                      </button>
                    </form>
                  </div>

                  {/* Complete Guest Table */}
                  {(() => {
                    // Combine database guests and batch guests cleanly with trimmed deduplication
                    const allGuestNames = Array.from(
                      new Set(
                        [
                          ...batchGuests.map((n) => n.trim()),
                          ...allDbGuests.map((g) => (g.name || '').trim()),
                        ].filter(Boolean)
                      )
                    );

                    const filteredNames = allGuestNames.filter((name) =>
                      name.toLowerCase().includes(searchQuery.toLowerCase())
                    );

                    return (
                      <div className={`border ${isLight ? 'border-amber-300 bg-amber-50/30' : 'border-amber-500/30 bg-black/50'} rounded-2xl overflow-hidden shadow-inner`}>
                        {/* Table Header with Counts & Active Invitation Context */}
                        <div className={`px-3.5 py-2.5 ${isLight ? 'bg-amber-100 border-amber-300' : 'bg-amber-950/70 border-amber-500/30'} border-b space-y-2 text-xs font-khmer`}>
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <Table className="w-4 h-4 text-amber-500" />
                              <span className={`${isLight ? 'text-amber-950' : 'text-amber-200'} font-bold`}>
                                {language === 'kh'
                                  ? `តារាងភ្ញៀវសរុប (${filteredNames.length} នាក់)`
                                  : `All Guests Table (${filteredNames.length})`}
                              </span>
                            </div>
                            <span className={`text-[11px] ${isLight ? 'text-amber-900 bg-amber-200/70 border-amber-300' : 'text-amber-300/80 bg-amber-500/10 border-amber-500/20'} px-2.5 py-0.5 rounded-full border`}>
                              {language === 'kh' ? 'មានឈ្មោះភ្ញៀវ · ចំណងជើង · រូបក្រប' : 'Guest · Title · Cover Included'}
                            </span>
                          </div>
                          <div className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl border ${isLight ? 'bg-white/90 border-amber-300/80' : 'bg-black/50 border-amber-500/25'}`}>
                            <img
                              key={effectiveCoverImage}
                              src={effectiveCoverImage}
                              alt={displayHeaderKh}
                              className="w-9 h-9 rounded-lg object-cover shrink-0 border border-amber-400/40"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                if (e.currentTarget.src !== fallbackCategoryCover) {
                                  e.currentTarget.src = fallbackCategoryCover;
                                }
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className={`text-[11px] font-bold truncate ${isLight ? 'text-amber-950' : 'text-amber-100'}`}>
                                {language === 'kh' ? displayHeaderKh : displayHeaderEn}
                              </div>
                              <div className={`text-[10px] truncate ${isLight ? 'text-neutral-600' : 'text-neutral-400'}`}>
                                {language === 'kh' ? selectedTemplate.titleKh : selectedTemplate.titleEn} · {effectiveDate}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Responsive Table Container */}
                        <div className="max-h-64 sm:max-h-80 overflow-y-auto">
                          {filteredNames.length === 0 ? (
                            <div className="p-6 text-center text-neutral-400 font-khmer text-xs">
                              {language === 'kh' ? 'រកមិនឃើញឈ្មោះភ្ញៀវទេ' : 'No guests found'}
                            </div>
                          ) : (
                            <table className="w-full text-left text-xs font-khmer border-collapse">
                              <thead className={`${isLight ? 'bg-neutral-100 text-amber-900' : 'bg-neutral-900/90 text-amber-300'} text-[11px] uppercase sticky top-0 border-b border-amber-300/20 backdrop-blur-md`}>
                                <tr>
                                  <th className="py-2.5 px-3 font-semibold text-center w-12">#</th>
                                  <th className="py-2.5 px-3 font-semibold">{language === 'kh' ? 'ឈ្មោះភ្ញៀវ' : 'Guest Name'}</th>
                                  <th className="py-2.5 px-3 font-semibold text-right w-36">{language === 'kh' ? 'សកម្មភាព' : 'Actions'}</th>
                                </tr>
                              </thead>
                              <tbody className={`divide-y ${isLight ? 'divide-amber-200/50' : 'divide-white/5'}`}>
                                {filteredNames.map((name, idx) => {
                                  const guestLink = getPublicShareUrl(name, activeEventId, selectedCategory, {
                                    customOrigin: selectedDomainOrigin,
                                    lang: targetShareLang,
                                    ownerId: effectiveScope,
                                    khFont: selectedKhmerFontSlug,
                                  });
                                  const isRowCopied = copiedGuestKey === name;
                                  return (
                                    <tr
                                      key={name}
                                      className={`${isLight ? 'hover:bg-amber-100/50' : 'hover:bg-amber-400/5'} transition-colors group`}
                                    >
                                      <td className={`py-2.5 px-3 text-center ${isLight ? 'text-neutral-500' : 'text-neutral-400'} text-[11px] font-mono`}>
                                        {idx + 1}
                                      </td>
                                      <td className="py-2.5 px-3">
                                        <div
                                          className={`font-semibold ${isLight ? 'text-neutral-900' : 'text-amber-100'} flex items-center gap-1.5`}
                                          style={{ fontFamily: activeKhmerFontFamily, lineHeight: 1.7 }}
                                        >
                                          <span>{name}</span>
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-3 text-right">
                                        <div className="flex items-center justify-end gap-1">
                                          <a
                                            href={guestLink}
                                            onClick={(e) => openPendingAwareLink(e, guestLink)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`p-1.5 rounded-lg ${isLight ? 'text-neutral-600 hover:text-amber-800 hover:bg-amber-200/60' : 'text-neutral-400 hover:text-amber-300 hover:bg-amber-400/10'} transition-colors`}
                                            title={guestLink}
                                          >
                                            <ExternalLink className="w-3.5 h-3.5" />
                                          </a>
                                          <button
                                            type="button"
                                            onClick={() => handleCopyBatchGuestLink(name)}
                                            disabled={copyingGuestKey === name}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-khmer font-bold flex items-center gap-1 transition-all disabled:opacity-70 ${
                                              isRowCopied
                                                ? 'bg-emerald-500 text-emerald-950 font-bold shadow'
                                                : isLight
                                                ? 'bg-amber-200 hover:bg-amber-300 text-amber-950 border border-amber-300'
                                                : 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/30'
                                            }`}
                                            title={guestLink}
                                          >
                                            {copyingGuestKey === name ? (
                                              <>
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                                <span>{language === 'kh' ? 'កំពុងបង្កើត...' : 'Copying...'}</span>
                                              </>
                                            ) : isRowCopied ? (
                                              <>
                                                <Check className="w-3 h-3 text-emerald-950 stroke-[3]" />
                                                <span>បានចម្លង</span>
                                              </>
                                            ) : (
                                              <>
                                                <Copy className="w-3 h-3" />
                                                <span>ចម្លងលីង</span>
                                              </>
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              setBatchGuests(batchGuests.filter((g) => g.trim() !== name));
                                              const dbMatch = allDbGuests.find((g) => (g.name || '').trim() === name);
                                              setAllDbGuests(allDbGuests.filter((g) => (g.name || '').trim() !== name));
                                              if (dbMatch && dbMatch.id) {
                                                try {
                                                  await deleteGuestFromFirebase(
                                                    dbMatch.id,
                                                    effectiveScope,
                                                    activeEventId,
                                                    name,
                                                    selectedCategory
                                                  );
                                                  const reloadedGuests = await fetchGuestsFromFirebase(
                                                    effectiveScope,
                                                    activeEventId,
                                                    selectedCategory
                                                  );
                                                  setAllDbGuests(Array.isArray(reloadedGuests) ? reloadedGuests : []);
                                                  window.dispatchEvent(
                                                    new CustomEvent('wedding:guests-updated', {
                                                      detail: {
                                                        ownerId: effectiveScope,
                                                        eventId: activeEventId,
                                                        guests: reloadedGuests,
                                                      },
                                                    })
                                                  );
                                                } catch (err) {
                                                  console.error('Error deleting guest:', err);
                                                }
                                              }
                                            }}
                                            className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                                            title={language === 'kh' ? 'លុប' : 'Delete'}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Public Access Reassurance Badge */}
              <div className={`p-3 rounded-2xl ${isLight ? 'bg-amber-50/80 border-amber-300' : 'bg-amber-950/30 border-amber-500/25'} border text-center font-khmer shrink-0`}>
                <div className={`flex items-center justify-center gap-1.5 text-xs font-semibold ${isLight ? 'text-emerald-700' : 'text-emerald-400'} mb-0.5`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{language === 'kh' ? 'តំណភ្ជាប់សាធារណៈ ១០០% ដំណើរការភ្លាមៗ' : '100% Public & Instant Access'}</span>
                </div>
                <p className={`text-[11px] ${isLight ? 'text-neutral-600' : 'text-neutral-300'}`}>
                  {language === 'kh'
                    ? 'ភ្ញៀវដែលទទួលបានតំណភ្ជាប់ ឬស្កេន QR Code អាចបើកមើលសំបុត្រអញ្ជើញបានភ្លាមៗ ដោយមិនបាច់ Login ឡើយ។'
                    : 'Recipients can immediately scan or open their invitation without logging in.'}
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
