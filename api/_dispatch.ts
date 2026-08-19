import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleApi } from '../server/router.js';

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export function dispatch(resource: string) {
  return async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-appraisal-token');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      return res.status(204).end();
    }

    let body: Record<string, unknown> = {};
    if (req.body && typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body) as Record<string, unknown>;
      } catch {
        body = {};
      }
    } else if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      body = req.body as Record<string, unknown>;
    } else if (Buffer.isBuffer(req.body)) {
      try {
        body = JSON.parse(req.body.toString('utf8')) as Record<string, unknown>;
      } catch {
        body = {};
      }
    }

    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.query ?? {})) {
      query[key] = first(value);
    }
    const token = req.headers['x-appraisal-token'];
    const result = await handleApi({
      method: req.method ?? 'GET',
      resource,
      query,
      body,
      token: typeof token === 'string' ? token : null,
    });
    if (result.status === 204) return res.status(204).end();
    return res.status(result.status).json(result.body ?? null);
  };
}
