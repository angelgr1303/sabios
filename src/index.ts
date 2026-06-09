// Cloudflare Workers Static Assets entry for the Sabios PWA.
//
// Sirve los assets estáticos tal cual (incluido el SPA fallback a index.html)
// y, SOLO sobre los documentos HTML, reescribe <link rel="canonical"> y
// <meta property="og:url"> según la ruta solicitada.
//
// Motivo: al ser un SPA, todas las rutas devuelven el mismo index.html con un
// canonical fijo al home. Eso hacía que Google fusionara /landing, /privacy y
// /mundial/* en "/" y no las indexara por separado. Aquí les damos un canonical
// propio por ruta. No toca assets, manifest, service worker ni JSON: la PWA
// funciona exactamente igual.
//
// Reversible: restaurar el cuerpo a `return env.ASSETS.fetch(request);` deja
// todo como estaba.

const ORIGIN = 'https://sabiosporra.com';

// Parámetros de tracking de terceros que NO usa la app ni GA4. Crean URLs
// duplicadas en Google (p. ej. el backlink de uicomet con ?ref=...). Un
// rel=canonical es solo una pista que Google puede ignorar si el enlace
// externo es fuerte; un 301 que los elimina es una directiva y consolida la
// URL de forma definitiva. Se PRESERVAN utm_* y gclid (GA4 los lee para la
// atribución de campaña) y cualquier parámetro funcional de la app.
// Reversible: vaciar este set desactiva los redirects sin tocar nada más.
const TRACKING_PARAMS = new Set([
  'ref',
  'fbclid',
  'igshid',
  'mc_cid',
  'mc_eid',
  'mkt_tok',
]);

// Rutas de contenido indexables (alineadas con frontend/src/sitemap.xml).
// Cualquier otra ruta (app, auth, etc.) cae al home para no competir en el índice.
// NOTE: /landing is intentionally absent — it now redirects to "/", so its
// canonical resolves to the home URL (the else-branch of canonicalFor).
const INDEXABLE_PATHS = new Set([
  '/',
  '/privacy',
  '/about',
  '/contact',
  '/mundial/grupos',
  '/mundial/calendario',
  '/mundial-2026',
  '/como-jugar',
  '/reglas-puntuacion',
  '/preguntas-frecuentes',
]);

function canonicalFor(pathname: string): string {
  let p = pathname;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1); // normaliza barra final
  // Blog index and every article are self-canonical (slugs are open-ended).
  if (p === '/blog' || p.startsWith('/blog/')) return `${ORIGIN}${p}`;
  return INDEXABLE_PATHS.has(p) ? `${ORIGIN}${p}` : `${ORIGIN}/`;
}

// Reescribe un atributo de los elementos que casan con el selector.
class AttrSetter {
  constructor(private readonly attr: string, private readonly value: string) {}
  element(el: { setAttribute(name: string, value: string): void }): void {
    el.setAttribute(this.attr, this.value);
  }
}

export default {
  async fetch(
    request: Request,
    env: { ASSETS: { fetch: (r: Request) => Promise<Response> } },
  ): Promise<Response> {
    // 301 que elimina los parámetros de tracking puros, dejando la URL
    // canónica. Solo en GET/HEAD; preserva path y el resto de la query.
    if (request.method === 'GET' || request.method === 'HEAD') {
      const url = new URL(request.url);
      let stripped = false;
      for (const p of TRACKING_PARAMS) {
        if (url.searchParams.has(p)) {
          url.searchParams.delete(p);
          stripped = true;
        }
      }
      if (stripped) {
        return Response.redirect(url.toString(), 301);
      }
    }

    const response = await env.ASSETS.fetch(request);

    // Solo tocamos documentos HTML; el resto (JS, manifest, SW, JSON…) pasa intacto.
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) return response;

    const canonical = canonicalFor(new URL(request.url).pathname);

    // HTMLRewriter es streaming: no bufferiza ni cambia el resto del documento.
    return new (globalThis as any).HTMLRewriter()
      .on('link[rel="canonical"]', new AttrSetter('href', canonical))
      .on('meta[property="og:url"]', new AttrSetter('content', canonical))
      .transform(response);
  },
};
