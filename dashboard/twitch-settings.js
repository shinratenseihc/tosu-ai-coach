const profileForm = document.getElementById('profileForm');
const displayCard = [...profileForm.querySelectorAll('.form-card')].find(card => card.querySelector('h3')?.textContent === 'Affichage');
const twitchCard = document.createElement('article');
twitchCard.className = 'form-card';
twitchCard.innerHTML = `<h3>Sortie du coach</h3>
  <p>Choisis une seule destination. Connecte Twitch une fois : le compte et la chaîne sont détectés automatiquement.</p>
  <div class="grid">
    <label>Destination<select name="output_destination"><option value="overlay">Fenêtre TOSU</option><option value="twitch">Chat Twitch</option></select></label>
    <label>Chaîne cible<input name="twitch_channel" maxlength="25" placeholder="automatique après connexion"></label>
    <label class="check"><input name="twitch_natural_messages" type="checkbox" checked> Messages naturels — le compte Twitch sert déjà de nom, sans préfixe du coach</label>
  </div>
  <p id="destinationNotice" class="destination-notice"></p>
  <div class="save-row">
    <span id="twitchStatus">Non connecté à Twitch</span>
    <button type="button" id="twitchConnectButton">Se connecter avec Twitch</button>
    <button type="button" id="twitchDisconnectButton">Déconnecter</button>
    <button type="button" id="twitchTestButton">Tester dans le chat</button>
  </div>`;
profileForm.insertBefore(twitchCard, displayCard);

let twitchPollTimer = null;

function updateDestinationNotice() {
  const twitch = profileForm.elements.output_destination.value === 'twitch';
  const notice = document.getElementById('destinationNotice');
  notice.classList.toggle('warning', twitch);
  notice.textContent = twitch
    ? 'Chat Twitch actif : la fenêtre Coach IA est volontairement masquée dans TOSU.'
    : 'Fenêtre TOSU active : aucun message de coaching ne sera envoyé dans le chat Twitch.';
}

profileForm.elements.output_destination.onchange = updateDestinationNotice;

async function loadTwitchSettings() {
  const [cfg, auth] = await Promise.all([api('/api/config'), api('/api/twitch/auth/status')]);
  profileForm.elements.output_destination.value = cfg.output_destination || 'overlay';
  updateDestinationNotice();
  profileForm.elements.twitch_channel.value = cfg.twitch_channel || '';
  profileForm.elements.twitch_natural_messages.checked = cfg.twitch_natural_messages !== false;
  document.getElementById('twitchStatus').textContent = auth.message || 'Non connecté à Twitch';
  document.getElementById('twitchConnectButton').textContent = auth.state === 'authorized' ? 'Reconnecter Twitch' : 'Se connecter avec Twitch';
  document.getElementById('twitchDisconnectButton').hidden = !cfg.twitch_connected;
  document.getElementById('twitchTestButton').hidden = !cfg.twitch_connected;
  if (auth.state === 'authorized' || auth.state === 'error') {
    clearInterval(twitchPollTimer);
    twitchPollTimer = null;
  }
}

const originalLoadProfile = loadProfile;
loadProfile = async function loadProfileWithTwitch() {
  await originalLoadProfile();
  await loadTwitchSettings();
};

const originalProfileSubmit = profileForm.onsubmit;
profileForm.onsubmit = async event => {
  event.preventDefault();
  await originalProfileSubmit.call(profileForm, { preventDefault() {}, currentTarget: profileForm });
  await api('/api/config', {
    method: 'POST',
    body: JSON.stringify({
      output_destination: profileForm.elements.output_destination.value,
      twitch_channel: profileForm.elements.twitch_channel.value,
      twitch_natural_messages: profileForm.elements.twitch_natural_messages.checked,
    }),
  });
  await loadTwitchSettings();
};

document.getElementById('twitchConnectButton').onclick = async () => {
  const popup = window.open('about:blank', '_blank');
  const message = document.getElementById('twitchStatus');
  message.textContent = 'Création de la demande Twitch…';
  try {
    const auth = await api('/api/twitch/auth/start', { method: 'POST', body: '{}' });
    message.textContent = `Code ${auth.userCode} — autorisation en attente`;
    if (popup) popup.location = auth.verificationUri;
    else window.open(auth.verificationUri, '_blank');
    clearInterval(twitchPollTimer);
    twitchPollTimer = setInterval(() => loadTwitchSettings().catch(() => {}), 2000);
  } catch (error) {
    popup?.close();
    message.textContent = `Échec : ${error.message}`;
  }
};

document.getElementById('twitchDisconnectButton').onclick = async () => {
  await api('/api/twitch/auth/disconnect', { method: 'POST', body: '{}' });
  await loadTwitchSettings();
};

document.getElementById('twitchTestButton').onclick = async () => {
  const message = document.getElementById('twitchStatus');
  message.textContent = 'Envoi…';
  try {
    await api('/api/twitch/test', { method: 'POST', body: '{}' });
    message.textContent = 'Message de test envoyé dans le chat';
  } catch (error) {
    message.textContent = `Échec : ${error.message}`;
  }
};
