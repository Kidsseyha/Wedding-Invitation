import * as fs from 'fs';
import * as path from 'path';
import { EVENT_PRESETS, findTemplatePreset } from '../data/eventTemplates.js';
import {
  DEFAULT_PRESET_EVENT_ID,
  GUEST_PUBLIC_SCOPE,
  getScopedEventId,
  isGlobalSharedPresetId,
  stripScopedEventId,
} from './userScope.js';
import { resolveRecordDatabaseId } from './userDatabase.js';
import { findUserDbEvent, shouldIncludePublicRecord } from './serverIsolation.js';
import {
  fetchEventFromFirestoreRest,
  isFirestoreReadQuotaExhausted,
  normalizeCategoryString,
  rehydrateEventPortraitFields,
  saveEventToFirestoreRest,
} from '../utils/shareMeta.js';
import { getEventTimestampMs, pickNewestDatabaseEvent } from '../utils/saveHelpers.js';

export const PRIMARY_OWNER_DB_ID = 'u_seyhayoeurn2017_euelkq';

export interface FirebaseRuntimeConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey?: string;
}

export function loadVercelFirebaseConfig(): FirebaseRuntimeConfig {
  const fallback: FirebaseRuntimeConfig = {
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'wedding-invitation-0007',
    firestoreDatabaseId:
      process.env.VITE_FIREBASE_DATABASE_ID ||
      'ai-studio-invitationonline-6145d4e3-f054-4b92-8181-aa9c53ee300a',
    apiKey: process.env.VITE_FIREBASE_API_KEY || undefined,
  };
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return {
        projectId: parsed.projectId || fallback.projectId,
        firestoreDatabaseId: parsed.firestoreDatabaseId || fallback.firestoreDatabaseId,
        apiKey: parsed.apiKey || fallback.apiKey,
      };
    }
  } catch {
    // ignore file read errors and use fallback
  }
  return fallback;
}

// Warm serverless runtime memory cache so POST /api/event updates are immediately reflected
const runtimeUserDbCache = new Map<string, Record<string, any>>();
let runtimeGlobalCache: Record<string, any> | null = null;

function getSafeUserEventsFilePath(dbId: string): string | null {
  const cleanId = (dbId || '').trim();
  if (!cleanId || cleanId === GUEST_PUBLIC_SCOPE || !/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) {
    return null;
  }
  const baseDir = path.resolve(process.cwd(), 'data', 'user_databases');
  const resolvedDir = path.resolve(baseDir, cleanId);
  if (!resolvedDir.startsWith(baseDir + path.sep)) {
    return null;
  }
  return path.join(resolvedDir, 'events.json');
}

export function readVercelUserDbEvents(dbId: string): Record<string, any> {
  const cleanId = (dbId || '').trim();
  if (!cleanId || cleanId === GUEST_PUBLIC_SCOPE) return {};
  if (runtimeUserDbCache.has(cleanId)) {
    return runtimeUserDbCache.get(cleanId)!;
  }
  const filePath = getSafeUserEventsFilePath(cleanId);
  let loaded: Record<string, any> = {};
  if (filePath && fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        loaded = parsed;
      }
    } catch {
      // ignore disk read errors
    }
  }
  runtimeUserDbCache.set(cleanId, loaded);
  return loaded;
}

export function readVercelGlobalEvents(): Record<string, any> {
  if (runtimeGlobalCache) {
    return runtimeGlobalCache;
  }
  let loaded: Record<string, any> = {};
  const filePath = path.join(process.cwd(), 'data', 'saved_events.json');
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        loaded = parsed;
      }
    } catch {
      // ignore disk read errors
    }
  }
  runtimeGlobalCache = loaded;
  return loaded;
}

export async function saveVercelEventRecord(rawBody: Record<string, any>): Promise<{
  event: Record<string, any>;
  ownerId: string;
  firestoreSaved: boolean;
}> {
  const firebaseCfg = loadVercelFirebaseConfig();
  const eventId = String(rawBody.id || DEFAULT_PRESET_EVENT_ID).trim() || DEFAULT_PRESET_EVENT_ID;
  const eventType = typeof rawBody.eventType === 'string' ? rawBody.eventType.trim() : '';
  const ownerId = typeof rawBody.ownerId === 'string' ? rawBody.ownerId.trim() : '';
  const ownerEmail = typeof rawBody.ownerEmail === 'string' ? rawBody.ownerEmail.trim() : '';
  const dbId = resolveRecordDatabaseId({ ownerId, ownerEmail, eventId });

  const clientMs = rawBody.updatedAt ? Date.parse(rawBody.updatedAt) || 0 : 0;
  let nowIso = new Date(Math.max(Date.now(), clientMs)).toISOString();

  const baseEvent: Record<string, any> =
    dbId && dbId !== GUEST_PUBLIC_SCOPE
      ? {
          ...rawBody,
          id: eventId,
          ownerId: ownerId && ownerId !== GUEST_PUBLIC_SCOPE ? ownerId : dbId,
          updatedAt: nowIso,
        }
      : {
          ...rawBody,
          id: eventId,
          updatedAt: nowIso,
        };

  let eventData = rehydrateEventPortraitFields(baseEvent) || baseEvent;

  if (dbId && dbId !== GUEST_PUBLIC_SCOPE) {
    const userDbEvents = readVercelUserDbEvents(dbId);
    const existingRecord = userDbEvents[eventId];
    const existingMs = existingRecord?.updatedAt ? Date.parse(existingRecord.updatedAt) || 0 : 0;
    const safeMs = Math.max(Date.now(), clientMs, existingMs + 1);
    nowIso = new Date(safeMs).toISOString();
    eventData = { ...eventData, updatedAt: nowIso };
    userDbEvents[eventId] = eventData;
    if (eventType) {
      userDbEvents[`user_${dbId}_type_${eventType}`] = eventData;
    }
    userDbEvents[`user_${dbId}_default`] = eventData;
    runtimeUserDbCache.set(dbId, userDbEvents);

    if (dbId === PRIMARY_OWNER_DB_ID) {
      const globalEvents = readVercelGlobalEvents();
      const strippedId = stripScopedEventId(eventId);
      const publicCopy: Record<string, any> = {
        ...eventData,
        id: strippedId,
      };
      delete publicCopy.ownerId;
      delete publicCopy.ownerEmail;
      globalEvents[strippedId] = publicCopy;
      if (eventType && !strippedId.toLowerCase().includes('modern') && !strippedId.toLowerCase().includes('mw001')) {
        globalEvents[`type_${eventType}`] = publicCopy;
      }
      runtimeGlobalCache = globalEvents;
    }
  } else if (!isGlobalSharedPresetId(eventId) || !ownerId || ownerId === GUEST_PUBLIC_SCOPE) {
    const globalEvents = readVercelGlobalEvents();
    globalEvents[eventId] = eventData;
    if (eventType) {
      globalEvents[`type_${eventType}`] = eventData;
    }
    globalEvents['default'] = eventData;
    runtimeGlobalCache = globalEvents;
  }

  let firestoreSaved = false;
  if (firebaseCfg.projectId) {
    firestoreSaved = await saveEventToFirestoreRest({
      projectId: firebaseCfg.projectId,
      databaseId: firebaseCfg.firestoreDatabaseId,
      apiKey: firebaseCfg.apiKey,
      event: eventData,
      ownerId: dbId || ownerId || undefined,
      ownerEmail: ownerEmail || undefined,
      timeoutMs: 1800,
    }).catch(() => false);
  }

  return {
    event: eventData,
    ownerId: dbId || ownerId || GUEST_PUBLIC_SCOPE,
    firestoreSaved,
  };
}

export async function resolveVercelEvent(params: {
  eventId?: string;
  eventType?: string;
  tplHint?: string;
  ownerId?: string;
  ownerEmail?: string;
  timeoutMs?: number;
}): Promise<{
  event: Record<string, any> | null;
  source: 'firestore' | 'server' | 'preset' | 'default' | 'not_found';
  ownerId?: string;
}> {
  const firebaseCfg = loadVercelFirebaseConfig();
  const eventId = (params.eventId || '').trim();
  const rawType = (params.eventType || '').trim();
  const eventType = normalizeCategoryString(rawType) || rawType;
  const tplHint = (params.tplHint || '').trim();
  const ownerId = (params.ownerId || '').trim();
  const ownerEmail = (params.ownerEmail || '').trim();
  const timeoutMs = params.timeoutMs ?? 1200;

  const dbId = resolveRecordDatabaseId({ ownerId, ownerEmail, eventId });
  const strippedId = eventId ? stripScopedEventId(eventId) : '';
  const preset =
    (strippedId ? findTemplatePreset(strippedId) : undefined) ||
    (tplHint ? findTemplatePreset(stripScopedEventId(tplHint)) : undefined) ||
    (eventType ? findTemplatePreset(eventType) : undefined);

  if (dbId && dbId !== GUEST_PUBLIC_SCOPE) {
    const userDbEvents = readVercelUserDbEvents(dbId);
    let diskFound = findUserDbEvent(userDbEvents, { eventId, eventType, dbId, tplHint });

    if (!diskFound) {
      const globalEvents = readVercelGlobalEvents();
      const legacyOwned: Record<string, any> = {};
      for (const [k, evt] of Object.entries(globalEvents)) {
        if (
          evt &&
          typeof evt === 'object' &&
          (evt.ownerId === dbId ||
            (ownerEmail && String(evt.ownerEmail || '').toLowerCase() === ownerEmail.toLowerCase()))
        ) {
          legacyOwned[k] = evt;
        }
      }
      diskFound = findUserDbEvent(legacyOwned, { eventId, eventType, dbId, tplHint });
    }

    let remoteFound: Record<string, any> | null = null;
    if (firebaseCfg.projectId && !isFirestoreReadQuotaExhausted()) {
      const candidateIds = Array.from(
        new Set(
          [
            eventId ? getScopedEventId(eventId, dbId) : '',
            preset?.sampleEvent?.id ? getScopedEventId(preset.sampleEvent.id, dbId) : '',
            !eventId && !preset ? getScopedEventId(DEFAULT_PRESET_EVENT_ID, dbId) : '',
          ].filter(Boolean)
        )
      );

      if (candidateIds.length > 0) {
        const docs = await Promise.all(
          candidateIds.map((cid) =>
            fetchEventFromFirestoreRest({
              projectId: firebaseCfg.projectId,
              databaseId: firebaseCfg.firestoreDatabaseId,
              apiKey: firebaseCfg.apiKey,
              eventId: cid,
              ownerId: dbId,
              ownerEmail: ownerEmail || undefined,
              timeoutMs,
            }).catch(() => null)
          )
        );
        const validDocs = docs.filter(
          (d): d is Record<string, any> => Boolean(d) && (!d?.ownerId || d.ownerId === dbId)
        );
        remoteFound = pickNewestDatabaseEvent(validDocs);
        if (remoteFound) {
          const hydratedRemote = rehydrateEventPortraitFields(remoteFound) || remoteFound;
          const targetScopedId = getScopedEventId(hydratedRemote.id || candidateIds[0], dbId);
          userDbEvents[targetScopedId] = { ...hydratedRemote, id: targetScopedId, ownerId: dbId };
          runtimeUserDbCache.set(dbId, userDbEvents);
          remoteFound = userDbEvents[targetScopedId];
        }
      }
    }

    const winning = pickNewestDatabaseEvent([remoteFound, diskFound]);
    if (winning) {
      const hydrated = rehydrateEventPortraitFields(winning) || winning;
      return {
        event: hydrated,
        source: remoteFound && winning === remoteFound ? 'firestore' : 'server',
        ownerId: dbId,
      };
    }

    if (eventId || eventType || tplHint) {
      if (preset) {
        return { event: preset.sampleEvent, source: 'preset', ownerId: dbId };
      }
      return { event: null, source: 'not_found', ownerId: dbId };
    }

    const defaultPreset = findTemplatePreset('wedding');
    return { event: defaultPreset?.sampleEvent || null, source: 'default', ownerId: dbId };
  }

  // Unauthenticated / public / unscoped lookup: check saved_events.json + PRIMARY_OWNER_DB_ID + Firestore REST
  const globalEvents = readVercelGlobalEvents();
  const primaryOwnerEvents = readVercelUserDbEvents(PRIMARY_OWNER_DB_ID);
  const primaryDiskFound = findUserDbEvent(primaryOwnerEvents, {
    eventId,
    eventType,
    dbId: PRIMARY_OWNER_DB_ID,
    tplHint,
  });

  let publicDiskFound: Record<string, any> | null = null;

  if (eventId) {
    if (globalEvents[eventId] && shouldIncludePublicRecord(globalEvents[eventId])) {
      publicDiskFound = globalEvents[eventId];
    } else if (strippedId && globalEvents[strippedId] && shouldIncludePublicRecord(globalEvents[strippedId])) {
      publicDiskFound = globalEvents[strippedId];
    } else if (globalEvents[`type_${eventId}`] && shouldIncludePublicRecord(globalEvents[`type_${eventId}`])) {
      publicDiskFound = globalEvents[`type_${eventId}`];
    } else if (
      eventType &&
      !strippedId.toLowerCase().includes('modern') &&
      !strippedId.toLowerCase().includes('mw001') &&
      globalEvents[`type_${eventType}`] &&
      shouldIncludePublicRecord(globalEvents[`type_${eventType}`])
    ) {
      publicDiskFound = globalEvents[`type_${eventType}`];
    }
  } else if (eventType) {
    if (globalEvents[`type_${eventType}`] && shouldIncludePublicRecord(globalEvents[`type_${eventType}`])) {
      publicDiskFound = globalEvents[`type_${eventType}`];
    } else {
      const match = Object.values(globalEvents).find(
        (e: any) => e?.eventType === eventType && shouldIncludePublicRecord(e)
      );
      if (match) publicDiskFound = match;
    }
  } else {
    if (globalEvents['default'] && shouldIncludePublicRecord(globalEvents['default'])) {
      publicDiskFound = globalEvents['default'];
    } else if (
      globalEvents[DEFAULT_PRESET_EVENT_ID] &&
      shouldIncludePublicRecord(globalEvents[DEFAULT_PRESET_EVENT_ID])
    ) {
      publicDiskFound = globalEvents[DEFAULT_PRESET_EVENT_ID];
    }
  }

  let publicRemoteFound: Record<string, any> | null = null;
  if (firebaseCfg.projectId && !isFirestoreReadQuotaExhausted()) {
    const publicTargetId = eventId || preset?.sampleEvent?.id || DEFAULT_PRESET_EVENT_ID;
    const primaryScopedTargetId = getScopedEventId(publicTargetId, PRIMARY_OWNER_DB_ID);
    const [unscopedFsDoc, primaryFsDoc] = await Promise.all([
      fetchEventFromFirestoreRest({
        projectId: firebaseCfg.projectId,
        databaseId: firebaseCfg.firestoreDatabaseId,
        apiKey: firebaseCfg.apiKey,
        eventId: publicTargetId,
        timeoutMs,
      }).catch(() => null),
      fetchEventFromFirestoreRest({
        projectId: firebaseCfg.projectId,
        databaseId: firebaseCfg.firestoreDatabaseId,
        apiKey: firebaseCfg.apiKey,
        eventId: primaryScopedTargetId,
        ownerId: PRIMARY_OWNER_DB_ID,
        timeoutMs,
      }).catch(() => null),
    ]);
    const remoteCandidates = [
      unscopedFsDoc && shouldIncludePublicRecord(unscopedFsDoc) ? unscopedFsDoc : null,
      primaryFsDoc && shouldIncludePublicRecord(primaryFsDoc) ? primaryFsDoc : null,
    ];
    publicRemoteFound = pickNewestDatabaseEvent(remoteCandidates);
  }

  const winningPublic = pickNewestDatabaseEvent([
    publicRemoteFound,
    primaryDiskFound && shouldIncludePublicRecord(primaryDiskFound) ? primaryDiskFound : null,
    publicDiskFound,
  ]);
  if (winningPublic) {
    const hydrated = rehydrateEventPortraitFields(winningPublic) || winningPublic;
    return {
      event: hydrated,
      source: publicRemoteFound && winningPublic === publicRemoteFound ? 'firestore' : 'server',
    };
  }

  if (eventId || eventType || tplHint) {
    if (preset) {
      return { event: preset.sampleEvent, source: 'preset' };
    }
    return { event: null, source: 'not_found' };
  }

  const defaultPreset = findTemplatePreset('wedding');
  return { event: defaultPreset?.sampleEvent || null, source: 'default' };
}

export async function resolveVercelTemplates(params: {
  ownerId?: string;
  ownerEmail?: string;
  forceRefresh?: boolean;
  timeoutMs?: number;
}): Promise<
  Array<{
    key: string;
    id: string;
    name?: string;
    eventType?: string;
    ownerId?: string;
    updatedAt?: string;
    event: Record<string, any>;
  }>
> {
  const firebaseCfg = loadVercelFirebaseConfig();
  const ownerId = (params.ownerId || '').trim();
  const ownerEmail = (params.ownerEmail || '').trim();
  const timeoutMs = params.timeoutMs ?? 1200;
  const dbId = resolveRecordDatabaseId({ ownerId, ownerEmail });

  let sourceEvents: Record<string, any> = {};

  if (dbId && dbId !== GUEST_PUBLIC_SCOPE) {
    const userDbEvents = readVercelUserDbEvents(dbId);
    const globalEvents = readVercelGlobalEvents();
    const legacyOwned: Record<string, any> = {};
    for (const [k, evt] of Object.entries(globalEvents)) {
      if (evt && typeof evt === 'object' && evt.ownerId === dbId) {
        legacyOwned[k] = evt;
      }
    }
    sourceEvents = { ...legacyOwned, ...userDbEvents };

    if (
      (params.forceRefresh || Object.keys(sourceEvents).length === 0) &&
      firebaseCfg.projectId &&
      !isFirestoreReadQuotaExhausted()
    ) {
      try {
        const candidateIds = Array.from(
          new Set([
            ...EVENT_PRESETS.map((p) => getScopedEventId(p.sampleEvent.id, dbId)),
            ...Object.keys(sourceEvents)
              .filter((k) => !k.startsWith('type_') && !k.startsWith('user_') && k !== 'default')
              .map((k) => getScopedEventId(sourceEvents[k]?.id || k, dbId)),
          ])
        );
        const fsResults = await Promise.all(
          candidateIds.map((scopedId) =>
            fetchEventFromFirestoreRest({
              projectId: firebaseCfg.projectId,
              databaseId: firebaseCfg.firestoreDatabaseId,
              apiKey: firebaseCfg.apiKey,
              eventId: scopedId,
              ownerId: dbId,
              ownerEmail: ownerEmail || undefined,
              timeoutMs,
            }).catch(() => null)
          )
        );
        for (const rawFsDoc of fsResults) {
          if (!rawFsDoc) continue;
          const fsDoc = rehydrateEventPortraitFields(rawFsDoc) || rawFsDoc;
          if (!fsDoc || (fsDoc.ownerId && fsDoc.ownerId !== dbId)) continue;
          const targetId = getScopedEventId(fsDoc.id || '', dbId);
          const normalizedFsDoc = { ...fsDoc, id: targetId, ownerId: dbId };
          const localExisting = sourceEvents[targetId] || userDbEvents[targetId];
          if (getEventTimestampMs(normalizedFsDoc) > getEventTimestampMs(localExisting)) {
            sourceEvents[targetId] = normalizedFsDoc;
            userDbEvents[targetId] = normalizedFsDoc;
            if (normalizedFsDoc.eventType) {
              userDbEvents[`user_${dbId}_type_${normalizedFsDoc.eventType}`] = normalizedFsDoc;
            }
          }
        }
        runtimeUserDbCache.set(dbId, userDbEvents);
      } catch {
        // ignore Firestore reconcile errors and use disk/runtime records
      }
    }
  } else {
    const globalEvents = readVercelGlobalEvents();
    for (const [k, evt] of Object.entries(globalEvents)) {
      if (shouldIncludePublicRecord(evt)) {
        sourceEvents[k] = evt;
      }
    }
  }

  return Object.keys(sourceEvents)
    .filter((key) => !key.startsWith('type_') && !key.startsWith('user_') && key !== 'default')
    .filter((key) =>
      dbId && dbId !== GUEST_PUBLIC_SCOPE
        ? !sourceEvents[key]?.ownerId || sourceEvents[key]?.ownerId === dbId
        : true
    )
    .map((key) => {
      const hydrated = rehydrateEventPortraitFields(sourceEvents[key]) || sourceEvents[key];
      return {
        key,
        id: hydrated?.id || key,
        name: hydrated?.name,
        eventType: hydrated?.eventType,
        ownerId: hydrated?.ownerId,
        updatedAt: hydrated?.updatedAt,
        event: hydrated,
      };
    });
}
