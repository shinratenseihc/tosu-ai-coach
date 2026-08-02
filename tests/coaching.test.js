const test = require('node:test');
const assert = require('node:assert/strict');
const { balancedToneInstruction, buildPrompt, buildSelectionPrompt, clampReport, coachingKnowledge, personalityInstruction, removeUnscheduledBreakAdvice, reportLimit } = require('../lib/coaching.js');

test('les personnalités restent distinctes et le compagnon privilégie le fun', () => {
  assert.match(personalityInstruction('analyst'), /factuel|données/);
  assert.match(personalityInstruction('training_companion'), /plaisir|fun|pote/);
  assert.notEqual(personalityInstruction('analyst'), personalityInstruction('sarcastic'));
});

test('le mode sarcastique impose un roast pur sans coaching', () => {
  const instruction = personalityInstruction('sarcastic');
  assert.match(instruction, /zéro coaching|zéro conseil/);
  assert.match(instruction, /Liberté totale/);
  assert.match(instruction, /différentes des précédents/);
  assert.doesNotMatch(instruction, /affectueux/);
});

test('le pote équilibré change de force exactement aux seuils 90 et 95', () => {
  assert.match(balancedToneInstruction({ accuracy: 89.99 }), /full force/);
  assert.match(balancedToneInstruction({ accuracy: 90 }), /franc et drôle/);
  assert.match(balancedToneInstruction({ accuracy: 94.99 }), /franc et drôle/);
  assert.match(balancedToneInstruction({ accuracy: 95 }), /léger/);
});

test('le pote équilibré garde le sarcasme tout en reconnaissant un gain de PP', () => {
  const instruction = balancedToneInstruction({ accuracy: 88, pp: 101.2, previousScore: { pp: 100 } });
  assert.match(instruction, /full force/);
  assert.match(instruction, /Gain réel de 1\.2 PP/);
  assert.match(instruction, /petit progrès validé/);
});

test('le pote équilibré augmente sa hype avec le gain de PP', () => {
  const tone = gain => balancedToneInstruction({ accuracy: 96, pp: 100 + gain, previousScore: { pp: 100 } });
  assert.match(tone(5), /sincèrement impressionné/);
  assert.match(tone(10), /vraie hype/);
  assert.match(tone(20), /très fier/);
  assert.match(tone(50), /très fier/);
  assert.match(tone(50.1), /complètement fou et surexcité/);
});

test('le pote équilibré n’invente aucun gain sans PP précédent', () => {
  assert.doesNotMatch(balancedToneInstruction({ accuracy: 96, pp: 100 }), /Gain réel|Gain énorme|Gain monstrueux/);
});

test('le prompt équilibré transmet la règle de ton calculée', () => {
  const prompt = buildPrompt({ record: { accuracy: 96, pp: 50, previousScore: { pp: 49 }, timing: null }, recent: [], config: { coach_name: 'Coach', personality: 'balanced', max_report_chars: 1000 }, language: 'fr', languageLabel: 'français', profile: {}, memory: {} });
  assert.match(prompt, /balancedTone/);
  assert.match(prompt, /Roast sarcastique léger/);
  assert.match(prompt, /petit progrès validé/);
});

test('le prompt Roast sanglant exclut le prompt général de coaching', () => {
  const prompt = buildPrompt({
    record: { accuracy: 82.4, misses: 17, combo: 123, timing: null },
    recent: [],
    config: { coach_name: 'Roast', personality: 'sarcastic', max_report_chars: 1000 },
    language: 'fr',
    languageLabel: 'français',
    profile: {},
    memory: { recentRoasts: ['Ancienne blague à ne pas copier'] },
  });
  assert.match(prompt, /ZÉRO conseil/);
  assert.match(prompt, /chiffres sont des munitions facultatives/);
  assert.match(prompt, /maximum 320 caractères/);
  assert.match(prompt, /Ancienne blague à ne pas copier/);
  assert.match(prompt, /tu as transformé X en Y/);
  assert.doesNotMatch(prompt, /Donne 1 ou 2 conseils/);
  assert.doesNotMatch(prompt, /Commence par ce qui était bon/);
});

test('le prompt ne transmet pas l’UR au fournisseur IA', () => {
  const prompt = buildPrompt({
    record: { accuracy: 98, timing: { average: -4, earlyPercent: 55, latePercent: 45, unstableRate: 170 }, fatigueAdvice: null },
    recent: [{ timing: { average: 2, earlyPercent: 40, latePercent: 60, unstableRate: 155 } }],
    config: { coach_name: 'Coach', personality: 'training_companion', max_report_chars: 1000 },
    language: 'fr',
    languageLabel: 'français',
    profile: {},
    memory: { runs: 2, tracks: [] },
  });

  assert.doesNotMatch(prompt, /unstableRate|170|155/);
  assert.match(prompt, /maximum 1000 caractères/);
  assert.match(prompt, /Compagnon d’entraînement/);
});

test('le filtre retire uniquement les phrases de pause non autorisées', () => {
  assert.equal(
    removeUnscheduledBreakAdvice('Ton aim progresse. Bois un peu et repose tes poignets. Travaille les bursts.'),
    'Ton aim progresse. Travaille les bursts.',
  );
});

test('la connaissance garde l’UR comme statistique secondaire', () => {
  assert.match(coachingKnowledge(), /statistique avancée secondaire/);
});

test('le prompt de sélection privilégie le pote commentateur sans commentaire brut', () => {
  const prompt = buildSelectionPrompt({
    record: { artist: 'A', title: 'T', difficulty: 'Insane', stars: 5.2, bpm: 180, totalAttempts: 0, communityMood: { kind: 'salty', sampleSize: 12, report: 'texte local à ne pas transmettre' } },
    config: { coach_name: 'Coach', personality: 'training_companion' },
    languageLabel: 'français',
  });
  assert.match(prompt, /pote commentateur|humour/i);
  assert.match(prompt, /maximum 280 caractères/);
  assert.doesNotMatch(prompt, /texte local à ne pas transmettre/);
});

test('clampReport conserve la limite et le défaut existants', () => {
  assert.equal(clampReport('abcdef', 4), 'abcd');
  assert.equal(clampReport('abc', 0), 'abc');
});

test('le Roast sanglant est toujours limité à 500 caractères', () => {
  assert.equal(reportLimit({ personality: 'sarcastic', max_report_chars: 1000 }), 500);
  assert.equal(reportLimit({ personality: 'sarcastic', max_report_chars: 300 }), 300);
  assert.equal(reportLimit({ personality: 'balanced', max_report_chars: 1000 }), 1000);
});
