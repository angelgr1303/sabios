export default {
  async fetch(request: Request, env: Record<string, unknown>): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === 'www.sabiosporra.com') {
      url.hostname = 'sabiosporra.com';
      return Response.redirect(url.toString(), 301);
    }

    return (env as { ASSETS: { fetch: (r: Request) => Promise<Response> } }).ASSETS.fetch(request);
  },
};
