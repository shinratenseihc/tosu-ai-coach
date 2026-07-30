const TWITCH_CLIENT_ID = 'hsgy3xbwkmpiocytldzzau4w2bhgv1';
const TWITCH_SCOPES = 'chat:read chat:edit';

async function twitchRequest(fetchImpl, url, options = {}) {
  const response = await fetchImpl(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.message || body.error || `Twitch HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return body;
}

function createTwitchAuth({ getConfig, saveConfig, syncChat = () => {}, log = () => {}, fetchImpl = fetch, setTimeoutImpl = setTimeout }) {
  let authStatus = { state: 'idle', message: 'Non connecté à Twitch' };
  let pollTimer = null;
  let refreshTimer = null;

  function form(values) {
    return new URLSearchParams(values).toString();
  }

  async function validate(accessToken) {
    return twitchRequest(fetchImpl, 'https://id.twitch.tv/oauth2/validate', {
      headers: { Authorization: `OAuth ${accessToken}` },
    });
  }

  function scheduleRefresh(expiresIn) {
    if (refreshTimer) clearTimeout(refreshTimer);
    const delay = Math.max(60000, (Number(expiresIn) - 300) * 1000);
    refreshTimer = setTimeoutImpl(() => refresh().catch(error => {
      authStatus = { state: 'error', message: `Reconnexion Twitch nécessaire : ${error.message}` };
    }), delay);
    refreshTimer.unref?.();
  }

  async function applyTokens(tokens) {
    const identity = await validate(tokens.access_token);
    const current = getConfig();
    saveConfig({
      ...current,
      output_destination: 'twitch',
      twitch_username: identity.login,
      twitch_channel: current.twitch_channel || identity.login,
      twitch_oauth_token: tokens.access_token,
      twitch_refresh_token: tokens.refresh_token || current.twitch_refresh_token || '',
    });
    authStatus = { state: 'authorized', message: `Connecté en tant que ${identity.login}`, username: identity.login };
    syncChat();
    scheduleRefresh(tokens.expires_in || identity.expires_in);
    log(`Twitch OAuth : compte ${identity.login} connecté`);
    return status();
  }

  async function poll(device) {
    try {
      const tokens = await twitchRequest(fetchImpl, 'https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form({ client_id: TWITCH_CLIENT_ID, scopes: TWITCH_SCOPES, device_code: device.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }),
      });
      await applyTokens(tokens);
    } catch (error) {
      if (error.status === 400 && /authorization_pending/i.test(error.message) && Date.now() < device.expiresAt) {
        pollTimer = setTimeoutImpl(() => poll(device), Math.max(1, device.interval) * 1000);
        pollTimer.unref?.();
        return;
      }
      authStatus = { state: 'error', message: error.message };
    }
  }

  async function start() {
    if (pollTimer) clearTimeout(pollTimer);
    const device = await twitchRequest(fetchImpl, 'https://id.twitch.tv/oauth2/device', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ client_id: TWITCH_CLIENT_ID, scopes: TWITCH_SCOPES }),
    });
    device.expiresAt = Date.now() + Number(device.expires_in) * 1000;
    authStatus = {
      state: 'pending',
      message: 'Autorisation Twitch en attente',
      userCode: device.user_code,
      verificationUri: device.verification_uri,
      expiresAt: device.expiresAt,
    };
    poll(device);
    return status();
  }

  async function refresh() {
    const refreshToken = getConfig().twitch_refresh_token;
    if (!refreshToken) throw new Error('Aucun jeton de renouvellement');
    const tokens = await twitchRequest(fetchImpl, 'https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ client_id: TWITCH_CLIENT_ID, grant_type: 'refresh_token', refresh_token: refreshToken }),
    });
    return applyTokens(tokens);
  }

  async function initialize() {
    const config = getConfig();
    if (!config.twitch_oauth_token) return;
    try {
      const identity = await validate(config.twitch_oauth_token);
      authStatus = { state: 'authorized', message: `Connecté en tant que ${identity.login}`, username: identity.login };
      scheduleRefresh(identity.expires_in);
    } catch {
      if (config.twitch_refresh_token) await refresh();
    }
  }

  function disconnect() {
    if (pollTimer) clearTimeout(pollTimer);
    if (refreshTimer) clearTimeout(refreshTimer);
    const current = getConfig();
    saveConfig({ ...current, output_destination: 'overlay', twitch_username: '', twitch_channel: '', twitch_oauth_token: '', twitch_refresh_token: '' });
    authStatus = { state: 'idle', message: 'Non connecté à Twitch' };
    syncChat();
    return status();
  }

  function status() { return { ...authStatus }; }
  return { disconnect, initialize, refresh, start, status };
}

module.exports = { TWITCH_CLIENT_ID, TWITCH_SCOPES, createTwitchAuth };
