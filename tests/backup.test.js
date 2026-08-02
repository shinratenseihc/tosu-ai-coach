const test = require('node:test');
const assert = require('node:assert/strict');
const { createBackupManager, safeConfig, validateBackup } = require('../lib/backup.js');

test('safeConfig exclut tous les secrets d’authentification', () => {
  const result = safeConfig({ coach_name: 'Coach', osu_client_secret: 'osu-secret', twitch_oauth_token: 'token', twitch_refresh_token: 'refresh' });
  assert.deepEqual(result, { coach_name: 'Coach' });
  assert.doesNotMatch(JSON.stringify(result), /secret|token|refresh/);
});

test('validateBackup refuse un fichier arbitraire', () => {
  assert.throws(() => validateBackup({ history: [] }), /invalide|incompatible/);
});

test('importData sauvegarde l’état actuel avant de restaurer les statistiques', () => {
  const writes = [];
  let config = { coach_name: 'Actuel', twitch_oauth_token: 'privé' };
  let history = [{ beatmapId: 1 }];
  let profiles = [{ current_rank: 100 }];
  const storage = {
    paths: { dataDir: 'C:\\data', profileHistory: 'C:\\data\\profile-history.json' },
    config: () => config, history: () => history, readJson: () => profiles,
    saveConfig: value => { config = value; }, saveHistory: value => { history = value; }, saveProfileHistory: value => { profiles = value; },
  };
  const fsImpl = { mkdirSync() {}, writeFileSync: (file, data) => writes.push({ file, data }) };
  const manager = createBackupManager({ storage, fsImpl, now: () => new Date('2026-08-02T12:00:00Z') });
  const result = manager.importData({ format: 'tosu-ai-coach-backup', version: 1, config: { coach_name: 'Importé', twitch_oauth_token: 'attaque' }, history: [{ beatmapId: 2 }], profileHistory: [{ current_rank: 90 }] });
  assert.equal(writes.length, 1);
  assert.match(writes[0].file, /pre-import-/);
  assert.match(writes[0].data, /Actuel/);
  assert.equal(config.coach_name, 'Importé');
  assert.equal(config.twitch_oauth_token, 'privé');
  assert.deepEqual(history, [{ beatmapId: 2 }]);
  assert.equal(result.historyCount, 1);
});
