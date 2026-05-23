// Dev frontend hits the PROD backend (no separate dev API yet — when we
// add api-dev.sabiosporra.com, flip apiBase/apiHost back to it).
// Lives at https://sabios-dev.angel13almansa.workers.dev served by the
// `sabios-dev` Worker (see wrangler.toml [env.dev]).
export const environment = {
  production: false,
  env: 'dev',
  apiBase: 'https://api.sabiosporra.com',
  apiHost: 'https://api.sabiosporra.com',
  apiVersion: 'v1',
  // PLACEHOLDER — replace with real VAPID public key from `npx web-push generate-vapid-keys`.
  vapidPublicKey: 'BCr13cVFME3AQyv1KT5O6GgXHUn_3K8BBcB7EI_R5hfrAH5KcI7JW9p4KtTQ0XBmQO7cE1jyDtBa_NvlL3myUPE',
};
