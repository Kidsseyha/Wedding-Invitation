import * as fs from 'fs';
import * as path from 'path';
import { findTemplatePreset } from '../src/data/eventTemplates.js';
import { stripScopedEventId } from '../src/lib/userScope.js';
import {
  normalizeCategoryString,
  resolveCategoryFromHints,
  resolveEventCoverImage,
  toAbsoluteHttpUrl,
} from '../src/utils/shareMeta.js';
import { resolveVercelEvent } from '../src/lib/vercelEventStore.js';

interface VercelReq {
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader: (name: string, value: string) => void;
  send: (body: string | Buffer) => void;
  redirect?: (code: number, url: string) => void;
}

function getHeader(req: VercelReq, key: string): string {
  const val = req.headers?.[key] ?? req.headers?.[key.toLowerCase()];
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

function getQueryParam(params: URLSearchParams, req: VercelReq, key: string): string {
  const fromUrl = params.get(key);
  if (fromUrl) return fromUrl;
  const fromReq = req.query?.[key];
  if (Array.isArray(fromReq)) return fromReq[0] || '';
  return fromReq || '';
}

export default async function handler(req: VercelReq, res: VercelRes) {
  try {
    const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host') || 'wedding-invitation-inky-kappa.vercel.app';
    const proto = getHeader(req, 'x-forwarded-proto') || 'https';
    const origin = `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`;

    const parsedUrl = new URL(req.url || '/api/og-image', origin);
    const params = parsedUrl.searchParams;

    const eventId = getQueryParam(params, req, 'id').trim();
    const ownerId = getQueryParam(params, req, 'ownerId').trim();
    const ownerEmail = getQueryParam(params, req, 'ownerEmail').trim();
    const tplHint = getQueryParam(params, req, 'tpl').trim();
    const rawType = (getQueryParam(params, req, 'type') || getQueryParam(params, req, 'category')).trim();
    const eventType = normalizeCategoryString(rawType);

    const resolvedEvt = await resolveVercelEvent({
      eventId,
      eventType: rawType,
      tplHint,
      ownerId,
      ownerEmail,
      timeoutMs: 1200,
    });
    let targetEvent: any = resolvedEvt.event;

    if (eventType) {
      const loadedCat = targetEvent
        ? targetEvent.eventType
          ? normalizeCategoryString(targetEvent.eventType)
          : targetEvent.id
          ? normalizeCategoryString(stripScopedEventId(targetEvent.id))
          : null
        : null;
      if (!targetEvent || (loadedCat && loadedCat !== eventType)) {
        const preset =
          (eventId ? findTemplatePreset(stripScopedEventId(eventId)) : undefined) ||
          (tplHint ? findTemplatePreset(stripScopedEventId(tplHint)) : undefined) ||
          findTemplatePreset(eventType);
        if (preset) targetEvent = preset.sampleEvent;
      }
    }

    if (!targetEvent) {
      const preset =
        (eventId ? findTemplatePreset(stripScopedEventId(eventId)) : undefined) ||
        (tplHint ? findTemplatePreset(stripScopedEventId(tplHint)) : undefined) ||
        findTemplatePreset('wedding');
      targetEvent = preset?.sampleEvent;
    }

    const category = resolveCategoryFromHints({
      queryType: rawType || null,
      eventType: targetEvent?.eventType,
      eventId: targetEvent?.id || eventId,
      eventName: targetEvent?.name,
    });

    const cover = resolveEventCoverImage(targetEvent, category);

    if (cover.startsWith('data:image/')) {
      const match = cover.match(/^data:(image\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?;base64,([\s\S]+)$/i);
      if (match && match[1] && match[2]) {
        const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
        const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
        return res.status(200).send(buffer);
      }
    }

    if (cover.startsWith('/')) {
      const cleanRel = cover.split('?')[0].replace(/^\/+/, '');
      const publicCandidate = path.resolve(process.cwd(), 'public', cleanRel);
      const distCandidate = path.resolve(process.cwd(), 'dist', cleanRel);
      const localFile =
        publicCandidate.startsWith(path.resolve(process.cwd(), 'public') + path.sep) && fs.existsSync(publicCandidate)
          ? publicCandidate
          : distCandidate.startsWith(path.resolve(process.cwd(), 'dist') + path.sep) && fs.existsSync(distCandidate)
          ? distCandidate
          : '';
      if (localFile) {
        const ext = path.extname(localFile).toLowerCase();
        const mimeType =
          ext === '.png'
            ? 'image/png'
            : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
            ? 'image/gif'
            : 'image/jpeg';
        const buffer = fs.readFileSync(localFile);
        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
        return res.status(200).send(buffer);
      }
    }

    const absoluteUrl = toAbsoluteHttpUrl(cover, origin);
    if (absoluteUrl.startsWith('http://') || absoluteUrl.startsWith('https://')) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const upstreamRes = await fetch(absoluteUrl, { signal: controller.signal });
        clearTimeout(timer);
        if (upstreamRes.ok) {
          const contentType = upstreamRes.headers.get('content-type') || 'image/jpeg';
          const arrayBuffer = await upstreamRes.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          if (buffer.length > 0) {
            res.setHeader('Content-Type', contentType);
            res.setHeader('Content-Length', String(buffer.length));
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
            return res.status(200).send(buffer);
          }
        }
      } catch {
        // Fallback to redirect if upstream fetch fails
      }
    }

    if (res.redirect) {
      return res.redirect(302, absoluteUrl);
    }
    res.setHeader('Location', absoluteUrl);
    return res.status(302).send('');
  } catch (err) {
    console.error('[Vercel OG Image Handler Error]:', err);
    res.setHeader('Location', '/assets/images/white_arch_columns_wedding_cover_1790394461049.jpg');
    return res.status(302).send('');
  }
}
