export default {
  async fetch(request: Request, env: { ASSETS: { fetch: (r: Request) => Promise<Response> } }): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === 'www.sabiosporra.com') {
      url.hostname = 'sabiosporra.com';
      return new Response(`Redirecting to ${url.toString()}`, {
        status: 301,
        headers: {
          'Location': url.toString(),
          'Cache-Control': 'no-store',
          'CDN-Cache-Control': 'no-store',
          'Cloudflare-CDN-Cache-Control': 'no-store',
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
