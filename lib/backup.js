const fs = require('node:fs');
const path = require('node:path');

const BACKUP_FORMAT = 'tosu-ai-coach-backup';
const BACKUP_VERSION = 1;
const PRIVATE_CONFIG_KEYS = new Set(['osu_client_secret', 'twitch_oauth_token', 'twitch_refresh_token']);

function safeConfig(config) {
  return Object.fromEntries(Object.entries(config || {}).filter(([key]) => !PRIVATE_CONFIG_KEYS.has(key)));
}

function validateBackup(payload) {
  if (!payload || payload.format !== BACKUP_FORMAT || Number(payload.version) !== BACKUP_VERSION) throw new Error('fichier de sauvegarde TOSU AI Coach invalide ou incompatible');
  if (!Array.isArray(payload.history) || !Array.isArray(payload.profileHistory)) throw new Error('sauvegarde incomplète : historique absent');
  if (payload.history.length > 10000 || payload.profileHistory.length > 5000) throw new Error('sauvegarde anormalement volumineuse');
  if (payload.config && (typeof payload.config !== 'object' || Array.isArray(payload.config))) throw new Error('profil de sauvegarde invalide');
  return payload;
}

function createBackupManager({ storage, fsImpl = fs, now = () => new Date() }) {
  function exportData() {
    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: now().toISOString(),
      config: safeConfig(storage.config()),
      history: storage.history(),
      profileHistory: storage.readJson(storage.paths.profileHistory, []),
    };
  }

  function importData(payload) {
    const backup = validateBackup(payload);
    const backupDir = path.join(storage.paths.dataDir, 'backups');
    fsImpl.mkdirSync(backupDir, { recursive: true });
    const stamp = now().toISOString().replace(/[:.]/g, '-');
    const safetyPath = path.join(backupDir, `pre-import-${stamp}.json`);
    fsImpl.writeFileSync(safetyPath, `${JSON.stringify(exportData(), null, 2)}\n`, 'utf8');
    const currentConfig = storage.config();
    const importedConfig = Object.fromEntries(Object.entries(safeConfig(backup.config || {})).filter(([key]) => Object.prototype.hasOwnProperty.call(currentConfig, key)));
    storage.saveConfig({ ...currentConfig, ...importedConfig });
    storage.saveHistory(backup.history);
    storage.saveProfileHistory(backup.profileHistory);
    return { historyCount: backup.history.length, profileHistoryCount: backup.profileHistory.length, safetyFile: path.basename(safetyPath) };
  }

  return { exportData, importData };
}

module.exports = { BACKUP_FORMAT, BACKUP_VERSION, createBackupManager, safeConfig, validateBackup };
