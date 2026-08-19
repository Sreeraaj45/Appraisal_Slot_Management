import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleApi } from '../server/router';

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export function dispatch(resource: string) {
  return async function handler(req: VercelRequest, res: VercelResponse) {
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.query ?? {})) {
      query[key] = first(value);
    }
    const token = req.headers['x-appraisal-token'];
    const result = await handleApi({
      method: req.method ?? 'GET',
      resource,
      query,
      body: (req.body ?? {}) as Record<string, unknown>,
      token: typeof token === 'string' ? token : null,
    });
    if (result.status === 204) return res.status(204).end();
    return res.status(result.status).json(result.body ?? null);
  };
}
