import { createHash } from 'crypto';
import { Request } from 'express';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function parseDurationToMs(d: string): number {
  const m = /^(\d+)([smhd])$/.exec(d.trim());
  if (!m) throw new Error(`Invalid duration: "${d}"`);
  return parseInt(m[1]) * ({ s: 1000, m: 60000, h: 3600000, d: 86400000 } as Record<string, number>)[m[2]];
}

export interface RequestMeta { ipAddress?: string; userAgent?: string; }
export function extractRequestMeta(req: Request): RequestMeta {
  return { ipAddress: req.ip, userAgent: req.headers['user-agent'] };
}
