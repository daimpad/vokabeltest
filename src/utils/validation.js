/** Small, defensive helpers for validating untrusted data (LocalStorage, imports). */

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function toInt(v, { min = 0, max = Number.MAX_SAFE_INTEGER, fallback = 0 } = {}) {
  const n = typeof v === 'number' ? v : Number.NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function toNumber(v, { min = 0, max = 1, fallback = 0 } = {}) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

export const toBool = (v) => v === true;

export function toStringOf(v, allowed, fallback) {
  return typeof v === 'string' && allowed.includes(v) ? v : fallback;
}

export function toSafeKey(v, re = /^[a-z0-9_>-]{1,64}$/i) {
  return typeof v === 'string' && re.test(v) ? v : null;
}

/** Maps an object with validated keys/values; drops everything else. */
export function mapObject(obj, keyFn, valueFn) {
  const out = {};
  if (!isPlainObject(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const key = keyFn(k);
    if (key === null) continue;
    const value = valueFn(v, key);
    if (value !== undefined) out[key] = value;
  }
  return out;
}
