const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createTwitchChat, normalizeChannel, splitMessage, truncateUtf8 } = require('../lib/twitch-chat.js');

function fakeTls() {
  const writes = [];
  let socket;
  return {
    writes,
    get socket() { return socket; },
    connect(_options, callback) {
      socket = new EventEmitter();
      socket.write = value => { writes.push(value); };
      socket.setEncoding = () => {};
      socket.end = () => {};
      socket.destroy = () => {};
      process.nextTick(callback);
      return socket;
    },
  };
}

test('normalise une chaîne Twitch', () => {
  assert.equal(normalizeChannel(' #Ma_Chaine '), 'ma_chaine');
});

test('tronque sans couper un caractère UTF-8', () => {
  const result = truncateUtf8('é'.repeat(300), 20);
  assert.ok(Buffer.byteLength(result, 'utf8') <= 20);
  assert.match(result, /…$/);
});

test('découpe un long conseil en parties numérotées sans perdre de texte', () => {
  const source = `${'Premier conseil utile. '.repeat(15)}${'Deuxième idée concrète. '.repeat(15)}`.trim();
  const parts = splitMessage(source, 120);
  assert.ok(parts.length > 2);
  parts.forEach((part, index) => {
    assert.match(part, new RegExp(`^\\(${index + 1}/${parts.length}\\) `));
    assert.ok(Buffer.byteLength(part, 'utf8') <= 140);
  });
  assert.equal(parts.map(part => part.replace(/^\(\d+\/\d+\) /, '')).join(' ').replace(/\s+/g, ' '), source.replace(/\s+/g, ' '));
});

test('envoie les parties dans l’ordre avec un délai anti-spam', async () => {
  const transport = fakeTls();
  const timers = [];
  const config = { output_destination: 'twitch', twitch_username: 'coachbot', twitch_channel: 'streamer', twitch_oauth_token: 'secret' };
  const chat = createTwitchChat({ getConfig: () => config, tlsImpl: transport, messageInterval: 1200, setTimeoutImpl: callback => { timers.push(callback); return { unref() {} }; } });
  chat.connect();
  await new Promise(resolve => process.nextTick(resolve));
  transport.socket.emit('data', ':server 366 coachbot #streamer :End\r\n');
  const result = chat.send('Phrase utile. '.repeat(80));
  assert.ok(result.parts > 1);
  assert.equal(transport.writes.filter(line => line.includes('PRIVMSG')).length, 1);
  while (timers.length) timers.shift()();
  const sent = transport.writes.filter(line => line.includes('PRIVMSG'));
  assert.equal(sent.length, result.parts);
  assert.match(sent[0], /\(1\/\d+\)/);
  assert.match(sent.at(-1), new RegExp(`\\(${result.parts}/${result.parts}\\)`));
  chat.disconnect();
});

test('le Roast sanglant reste dans un seul message Twitch', async () => {
  const transport = fakeTls();
  const config = { output_destination: 'twitch', personality: 'sarcastic', twitch_username: 'coachbot', twitch_channel: 'streamer', twitch_oauth_token: 'secret', coach_name: 'Roast' };
  const chat = createTwitchChat({ getConfig: () => config, tlsImpl: transport });
  chat.connect();
  await new Promise(resolve => process.nextTick(resolve));
  transport.socket.emit('data', ':server 366 coachbot #streamer :End\r\n');
  chat.publish({ status: 'ready', report: 'é'.repeat(500), updatedAt: 99 });
  const sent = transport.writes.filter(line => line.includes('PRIVMSG'));
  assert.equal(sent.length, 1);
  assert.ok(Buffer.byteLength(sent[0], 'utf8') < 512);
  chat.disconnect();
});

test('se connecte, répond au PING et publie un message naturel une seule fois', async () => {
  const transport = fakeTls();
  const config = { output_destination: 'twitch', twitch_username: 'coachbot', twitch_channel: 'streamer', twitch_oauth_token: 'secret', coach_name: 'Coach' };
  const chat = createTwitchChat({ getConfig: () => config, tlsImpl: transport, reconnectDelay: 10 });
  chat.connect();
  await new Promise(resolve => process.nextTick(resolve));
  transport.socket.emit('data', ':server 366 coachbot #streamer :End\r\nPING :tmi.twitch.tv\r\n');
  const state = { status: 'ready', report: 'Bien joué !', updatedAt: 42 };
  chat.publish(state);
  chat.publish(state);
  assert.ok(transport.writes.includes('PASS oauth:secret\r\nNICK coachbot\r\nJOIN #streamer\r\n'));
  assert.ok(transport.writes.includes('PONG :tmi.twitch.tv\r\n'));
  assert.equal(transport.writes.filter(line => line.includes('PRIVMSG')).length, 1);
  assert.ok(transport.writes.includes('PRIVMSG #streamer :Bien joué !\r\n'));
  chat.disconnect();
});

test('peut conserver le préfixe du coach si les messages naturels sont désactivés', async () => {
  const transport = fakeTls();
  const config = { output_destination: 'twitch', twitch_natural_messages: false, twitch_username: 'coachbot', twitch_channel: 'streamer', twitch_oauth_token: 'secret', coach_name: 'Coach' };
  const chat = createTwitchChat({ getConfig: () => config, tlsImpl: transport });
  chat.connect();
  await new Promise(resolve => process.nextTick(resolve));
  transport.socket.emit('data', ':server 366 coachbot #streamer :End\r\n');
  chat.publish({ status: 'ready', report: 'Bien joué !', updatedAt: 43 });
  assert.ok(transport.writes.includes('PRIVMSG #streamer :Coach: Bien joué !\r\n'));
  chat.disconnect();
});

test('ne publie pas les commentaires de sélection dans Twitch', async () => {
  const transport = fakeTls();
  const config = { output_destination: 'twitch', twitch_username: 'coachbot', twitch_channel: 'streamer', twitch_oauth_token: 'secret' };
  const chat = createTwitchChat({ getConfig: () => config, tlsImpl: transport });
  chat.connect();
  await new Promise(resolve => process.nextTick(resolve));
  transport.socket.emit('data', ':server 366 coachbot #streamer :End\r\n');
  chat.publish({ status: 'selected', report: 'Cette map pique.', updatedAt: 1 });
  assert.equal(transport.writes.filter(line => line.includes('PRIVMSG')).length, 0);
  chat.disconnect();
});
