// The only URL parser: http(s) or null, never throws.
export function url(value, base = location.href) {
  if (value == null || String(value).trim() === '') return null;
  try {
    const result = new URL(value, base);
    return /^https?:$/.test(result.protocol) ? result : null;
  } catch (e) {
    return null;
  }
}
