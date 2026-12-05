import { resolveVercelTemplates } from '../src/lib/vercelEventStore.js';

interface VercelReq {
  method?: string;
  url?: string;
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
  res.setHeader?.('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader?.('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.status(204);
    res.end?.();
    return;
  }

  const parsedUrl = new URL(req.url || '/api/templates', 'https://localhost');
  const ownerId = getParam(parsedUrl.searchParams, req, 'ownerId').trim();
  const ownerEmail = getParam(parsedUrl.searchParams, req, 'ownerEmail').trim();
  const forceRefresh = Boolean(
    getParam(parsedUrl.searchParams, req, '_t') ||
      getParam(parsedUrl.searchParams, req, 'force') === '1' ||
      getParam(parsedUrl.searchParams, req, 'force') === 'true'
  );

  const templates = await resolveVercelTemplates({
    ownerId,
    ownerEmail,
    forceRefresh,
    timeoutMs: 1200,
  });

  return res.status(200).json({
    success: true,
    templates,
  });
}
