// Thin wrapper over the PAYchat Partner API. The key lives only on the server.
const BASE = 'https://paychat.info/api/partner';

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'x-api-key': process.env.PAYCHAT_API_KEY, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err = new Error(json.error?.message || `PAYchat HTTP ${res.status}`);
    err.code = json.error?.code;
    throw err;
  }
  return json;
}

module.exports = {
  get: (path, query = {}) => call('GET', path + '?' + new URLSearchParams(query)),
  createCheckout: (body) => call('POST', '/shop/checkouts', body)
};
