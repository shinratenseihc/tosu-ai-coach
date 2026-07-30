const identityCard = [...profileForm.querySelectorAll('.form-card')].find(card => card.querySelector('h3')?.textContent === 'Identité du coach');
const identityGrid = identityCard?.querySelector('.grid');
if (identityGrid) {
  const languageLabel = document.createElement('label');
  languageLabel.innerHTML = `Langue du coach<select name="language">
    <option value="auto">Automatique (langue de Windows)</option>
    <option value="fr">Français</option>
    <option value="en">English</option>
    <option value="de">Deutsch</option>
    <option value="es">Español</option>
    <option value="it">Italiano</option>
    <option value="pt">Português</option>
    <option value="nl">Nederlands</option>
    <option value="pl">Polski</option>
    <option value="tr">Türkçe</option>
    <option value="ru">Русский</option>
    <option value="uk">Українська</option>
    <option value="ja">日本語</option>
    <option value="ko">한국어</option>
    <option value="zh">中文</option>
  </select>`;
  identityGrid.appendChild(languageLabel);
}

const loadProfileBeforeLanguage = loadProfile;
loadProfile = async function loadProfileWithLanguage() {
  await loadProfileBeforeLanguage();
  const cfg = await api('/api/config');
  profileForm.elements.language.value = cfg.language || 'auto';
};

const submitBeforeLanguage = profileForm.onsubmit;
profileForm.onsubmit = async event => {
  event.preventDefault();
  await submitBeforeLanguage.call(profileForm, { preventDefault() {}, currentTarget: profileForm });
  await api('/api/config', {
    method: 'POST',
    body: JSON.stringify({ language: profileForm.elements.language.value }),
  });
  document.getElementById('saveMessage').textContent = 'Profil et langue enregistrés';
};
