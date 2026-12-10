/**
 * Atribuição de origem (first-touch): de onde veio quem se cadastrou.
 * Guardado num cookie 1st-party (90 dias) para o servidor (auth/callback) também ler.
 * Sem dados pessoais — só utm_*, referrer e página de entrada.
 */
export const ATTR_COOKIE = "instauto_attr";
const MAX_AGE = 60 * 60 * 24 * 90;

export type Attribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  ref?: string;
  referrer?: string;
  landing?: string;
  first_seen?: string;
};

const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"] as const;

function clip(v: string | null | undefined, n = 150) {
  return v ? v.slice(0, n) : undefined;
}

export function parseAttribution(raw: string | undefined | null): Attribution | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw));
    return v && typeof v === "object" ? (v as Attribution) : null;
  } catch {
    return null;
  }
}

/** Client: grava a 1ª origem. Se chegar uma visita nova COM utm, ela substitui uma origem sem utm. */
export function captureAttribution() {
  if (typeof window === "undefined") return;
  try {
    const params = new URLSearchParams(window.location.search);
    const hasUtm = KEYS.some((k) => params.get(k));
    const current = readAttribution();
    if (current && (current.utm_source || current.ref || !hasUtm)) return;

    let referrer: string | undefined;
    try {
      const r = document.referrer ? new URL(document.referrer) : null;
      if (r && r.host !== window.location.host) referrer = clip(r.host);
    } catch {}

    const attr: Attribution = { first_seen: new Date().toISOString(), landing: clip(window.location.pathname), referrer };
    for (const k of KEYS) {
      const v = clip(params.get(k));
      if (v) attr[k] = v;
    }
    document.cookie = `${ATTR_COOKIE}=${encodeURIComponent(JSON.stringify(attr))}; path=/; max-age=${MAX_AGE}; samesite=lax`;
  } catch {}
}

/** Client: lê a origem salva. */
export function readAttribution(): Attribution | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${ATTR_COOKIE}=([^;]*)`));
  return parseAttribution(m?.[1]);
}
