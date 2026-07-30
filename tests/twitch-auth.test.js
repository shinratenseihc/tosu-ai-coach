const test = require('node:test');
const assert = require('node:assert/strict');
const { TWITCH_CLIENT_ID, TWITCH_SCOPES, createTwitchAuth } = require('../lib/twitch-auth.js');

function response(body, ok = true, status = 200) {
  return { ok, status, json: async () => body };
}

test('le Device Code Flow utilise le client public et enregistre automatiquement le compte', async () => {
  let config = { output_destination: 'overlay', twitch_channel: '' };
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.endsWith('/device')) return response({ device_code: 'device', user_code: 'ABCD', verification_uri: 'https://www.twitch.tv/activate', expires_in: 600, interval: 1 });
    if (url.endsWith('/token')) return response({ access_token: 'access', refresh_token: 'refresh', expires_in: 14400 });
    return response({ login: 'shinra', expires_in: 14400, scopes: ['chat:read', 'chat:edit'] });
  };
  const auth = createTwitchAuth({
    getConfig: () => config,
    saveConfig: next => { config = next; },
    fetchImpl,
    setTimeoutImpl: () => ({ unref() {} }),
  });
  const pending = await auth.start();
  assert.equal(pending.userCode, 'ABCD');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(config.twitch_username, 'shinra');
  assert.equal(config.twitch_channel, 'shinra');
  assert.equal(config.twitch_oauth_token, 'access');
  assert.equal(config.twitch_refresh_token, 'refresh');
  assert.equal(config.output_destination, 'twitch');
  assert.match(calls[0].options.body, new RegExp(`client_id=${TWITCH_CLIENT_ID}`));
  assert.equal(new URLSearchParams(calls[0].options.body).get('scopes'), TWITCH_SCOPES);
});

test('la déconnexion efface les jetons et réactive TOSU', () => {
  let config = { output_destination: 'twitch', twitch_username: 'bot', twitch_channel: 'live', twitch_oauth_token: 'access', twitch_refresh_token: 'refresh' };
  const auth = createTwitchAuth({ getConfig: () => config, saveConfig: next => { config = next; } });
  auth.disconnect();
  assert.equal(config.output_destination, 'overlay');
  assert.equal(config.twitch_oauth_token, '');
  assert.equal(config.twitch_refresh_token, '');
});
