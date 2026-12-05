import { resolveVercelEvent, saveVercelEventRecord } from '../src/lib/vercelEventStore.js';

interface VercelReq {
  method?: string;
  url?: string;
  body?: any;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader?: (name: string, value: string) => void;
  json: (body: unknown) => void;
  end?: () => void;
}

function getParam(params: URLSearchParams, req: VercelReq, key: string): string {
  const fromUrl = params.get(key);
  if (fromUrl) return fromUrl;
  const fromReq = req.query?.[key];
  if (Array.isArray(fromReq)) return fromReq[0] || '';
  return fromReq || '';
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader?.('Access-Control-Allow-Origin', '*');
  res.setHeader?.('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader?.('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.status(204);
    res.end?.();
    return;
  }

  if (method === 'POST') {
    const eventData = req.body;
    if (!eventData || typeof eventData !== 'object') {
      return res.status(400).json({ success: false, error: 'Invalid event data' });
    }
    const saved = await saveVercelEventRecord(eventData);
    return res.status(200).json({
      success: true,
      event: saved.event,
      ownerId: saved.ownerId,
      storage: saved.firestoreSaved ? 'firestore' : 'runtime',
    });
  }

  if (method === 'DELETE') {
    const parsedUrl = new URL(req.url || '/api/event', 'https://localhost');
    const eventId = getParam(parsedUrl.searchParams, req, 'id').trim();
    return res.status(200).json({ success: true, deleted: Boolean(eventId), id: eventId });
  }

  const parsedUrl = new URL(req.url || '/api/event', 'https://localhost');
  const eventId = getParam(parsedUrl.searchParams, req, 'id').trim();
  const ownerId = getParam(parsedUrl.searchParams, req, 'ownerId').trim();
  const ownerEmail = getParam(parsedUrl.searchParams, req, 'ownerEmail').trim();
  const tplHint = getParam(parsedUrl.searchParams, req, 'tpl').trim();
  const rawType = (
    getParam(parsedUrl.searchParams, req, 'type') || getParam(parsedUrl.searchParams, req, 'category')
  ).trim();

  const resolved = await resolveVercelEvent({
    eventId,
    eventType: rawType,
    tplHint,
    ownerId,
    ownerEmail,
    timeoutMs: 1200,
  });

  return res.status(200).json({
    success: true,
    event: resolved.event,
    source: resolved.source,
    ...(resolved.ownerId ? { ownerId: resolved.ownerId } : {}),
    ...(eventId ? { requestedId: eventId } : {}),
    ...(rawType ? { requestedType: rawType } : {}),
  });
}
