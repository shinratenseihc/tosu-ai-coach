const tls = require('node:tls');

function normalizeChannel(value) {
  return String(value || '').trim().replace(/^#/, '').toLowerCase();
}

function truncateUtf8(value, maxBytes = 450) {
  const input = String(value || '');
  if (Buffer.byteLength(input, 'utf8') <= maxBytes) return input;
  let output = '';
  for (const character of input) {
    if (Buffer.byteLength(`${output}${character}…`, 'utf8') > maxBytes) break;
    output += character;
  }
  return `${output.trimEnd()}…`;
}

function splitMessage(value, maxBytes = 430) {
  const input = String(value || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!input) return [];
  const parts = [];
  let remaining = input;
  while (Buffer.byteLength(remaining, 'utf8') > maxBytes) {
    let chunk = '';
    for (const character of remaining) {
      if (Buffer.byteLength(`${chunk}${character}`, 'utf8') > maxBytes) break;
      chunk += character;
    }
    const minimumBreak = Math.floor(chunk.length * 0.6);
    const candidates = [...chunk.matchAll(/[.!?;:,]\s|\s/g)].map(match => match.index + match[0].length);
    const preferred = candidates.filter(index => index >= minimumBreak).at(-1);
    if (preferred) chunk = chunk.slice(0, preferred);
    parts.push(chunk.trim());
    remaining = remaining.slice(chunk.length).trim();
  }
  if (remaining) parts.push(remaining);
  if (parts.length === 1) return parts;
  return parts.map((part, index) => `(${index + 1}/${parts.length}) ${part}`);
}

function createTwitchChat({ getConfig, log = () => {}, tlsImpl = tls, reconnectDelay = 5000, messageInterval = 1200, setTimeoutImpl = setTimeout }) {
  let socket = null;
  let reconnectTimer = null;
  let status = { state: 'disabled', message: 'Sortie Twitch désactivée' };
  let activeKey = '';
  let lastFingerprint = '';
  const messageQueue = [];
  let messageTimer = null;

  function credentials() {
    const config = getConfig();
    return {
      enabled: config.output_destination === 'twitch',
      username: String(config.twitch_username || '').trim().toLowerCase(),
      channel: normalizeChannel(config.twitch_channel),
      token: String(config.twitch_oauth_token || '').trim().replace(/^oauth:/i, ''),
    };
  }

  function clearReconnect() {
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  function disconnect(nextStatus = { state: 'disabled', message: 'Sortie Twitch désactivée' }) {
    clearReconnect();
    activeKey = '';
    if (socket) {
      socket.removeAllListeners();
      socket.end();
      socket.destroy();
      socket = null;
    }
    status = nextStatus;
  }

  function scheduleReconnect(key) {
    if (reconnectTimer || credentials().enabled === false) return;
    reconnectTimer = setTimeoutImpl(() => {
      reconnectTimer = null;
      if (credentials().enabled && key === activeKey) connect();
    }, reconnectDelay);
    reconnectTimer.unref?.();
  }

  function connect() {
    const auth = credentials();
    if (!auth.enabled) return disconnect();
    if (!auth.username || !auth.channel || !auth.token) {
      return disconnect({ state: 'incomplete', message: 'Renseigne le compte, la chaîne et le token OAuth Twitch' });
    }
    const key = `${auth.username}:${auth.channel}:${auth.token}`;
    if (socket && activeKey === key) return;
    disconnect({ state: 'connecting', message: `Connexion à #${auth.channel}…` });
    activeKey = key;
    status = { state: 'connecting', message: `Connexion à #${auth.channel}…` };
    let buffer = '';
    socket = tlsImpl.connect({ host: 'irc.chat.twitch.tv', port: 6697, servername: 'irc.chat.twitch.tv' }, () => {
      socket.write(`PASS oauth:${auth.token}\r\nNICK ${auth.username}\r\nJOIN #${auth.channel}\r\n`);
    });
    socket.setEncoding('utf8');
    socket.on('data', chunk => {
      buffer += chunk;
      const lines = buffer.split('\r\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (line.startsWith('PING ')) socket.write(`${line.replace('PING', 'PONG')}\r\n`);
        if (line.includes(' 366 ')) {
          status = { state: 'connected', message: `Connecté à #${auth.channel}` };
          log(`Twitch : connecté à #${auth.channel}`);
        }
        if (/Login authentication failed|Improperly formatted auth/i.test(line)) {
          status = { state: 'error', message: 'Authentification Twitch refusée : vérifie le token OAuth' };
          log('Twitch : authentification refusée');
        }
      }
    });
    socket.on('error', error => {
      status = { state: 'error', message: `Connexion Twitch impossible : ${error.message}` };
      log(`Twitch : ${error.message}`);
    });
    socket.on('close', () => {
      socket = null;
      if (credentials().enabled && activeKey === key) {
        if (status.state !== 'error') status = { state: 'reconnecting', message: 'Connexion Twitch interrompue, nouvelle tentative…' };
        scheduleReconnect(key);
      }
    });
  }

  function drainQueue() {
    if (messageTimer || status.state !== 'connected' || !socket || !messageQueue.length) return;
    const auth = credentials();
    socket.write(`PRIVMSG #${auth.channel} :${messageQueue.shift()}\r\n`);
    if (messageQueue.length) {
      messageTimer = setTimeoutImpl(() => {
        messageTimer = null;
        drainQueue();
      }, messageInterval);
      messageTimer.unref?.();
    }
  }

  function send(text, options = {}) {
    const auth = credentials();
    if (!auth.enabled) return { sent: false, reason: 'disabled' };
    if (status.state !== 'connected' || !socket) {
      connect();
      return { sent: false, reason: 'not_connected' };
    }
    const normalized = String(text || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    const messages = options.single ? [truncateUtf8(normalized, 430)].filter(Boolean) : splitMessage(normalized);
    if (!messages.length) return { sent: false, reason: 'empty' };
    messageQueue.push(...messages);
    drainQueue();
    return { sent: true, parts: messages.length };
  }

  function publish(state) {
    const config = getConfig();
    if (config.output_destination !== 'twitch' || !['ready', 'welcome'].includes(state.status) || !state.report) return;
    const fingerprint = `${state.updatedAt || ''}:${state.report}`;
    if (fingerprint === lastFingerprint) return;
    lastFingerprint = fingerprint;
    const prefix = String(config.coach_name || 'Coach IA').trim();
    const message = config.twitch_natural_messages === false ? `${prefix}: ${state.report}` : state.report;
    const result = send(message, { single: config.personality === 'sarcastic' });
    if (result.sent) log(`Twitch : conseil publié dans le chat (${result.parts} partie${result.parts > 1 ? 's' : ''})`);
    else if (result.reason === 'not_connected') log('Twitch : conseil non publié, chat pas encore connecté');
  }

  function testMessage() {
    const result = send(`${String(getConfig().coach_name || 'Coach IA').trim()}: connexion au chat validée ✅`);
    if (!result.sent) throw new Error(status.message);
    return status;
  }

  return { connect, disconnect, publish, send, status: () => ({ ...status }), sync: connect, testMessage };
}

module.exports = { createTwitchChat, normalizeChannel, splitMessage, truncateUtf8 };
