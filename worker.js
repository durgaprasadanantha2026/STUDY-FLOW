export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404) return response;

    const url = new URL(request.url);
    if (url.pathname.endsWith('/')) return response;

    const directoryIndex = new URL(url.pathname.replace(/\/+$/, '') + '/index.html', url);
    const retry = await env.ASSETS.fetch(new Request(directoryIndex, request));
    return retry.status === 404 ? response : retry;
  },
};
