export function emailAddress(value) {
  return /^[A-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Z0-9](?:[A-Z0-9.-]*[A-Z0-9])?\.[A-Z]{2,}$/i.test(value);
}
export function canonicalLink(raw, base) {
  let url;
  try { url = new URL(raw, base); } catch { return null; }
  if (url.protocol === 'mailto:') {
    if (!emailAddress(url.pathname) || url.search || url.hash) return null;
    const at = url.pathname.lastIndexOf('@');
    return 'mailto:' + url.pathname.slice(0,at) + '@' + url.pathname.slice(at+1).toLowerCase();
  }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) return null;
  return url.origin + url.pathname + url.search;
}
export function findReferences(text) {
  const pattern = /https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|[A-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  const found = [];
  for (const match of text.matchAll(pattern)) {
    const label = match[0].replace(/[.,;:!?)\]}]+$/, '');
    if (!label) continue;
    const href = /^https?:\/\//i.test(label) ? label : /^www\./i.test(label) ? 'https://' + label : 'mailto:' + label;
    if (canonicalLink(href)) found.push({start:match.index, end:match.index+label.length, label, href});
  }
  return found;
}
