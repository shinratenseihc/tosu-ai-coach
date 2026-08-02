const test = require('node:test');
const assert = require('node:assert/strict');
const { selectRecommendations } = require('../lib/recommendations.js');

const map = (id, overrides = {}) => ({ id, setId: id * 10, artist: 'Artist', title: `Map ${id}`, version: 'Insane', stars: 4.8, bpm: 180, length: 100, playCount: 1000, ...overrides });

test('les recommandations restent dans la zone et excluent les maps déjà jouées', () => {
  const result = selectRecommendations([map(1), map(2, { stars: 6 }), map(3)], { minStars: 4.5, maxStars: 5.2, playedBeatmapIds: [1] });
  assert.deepEqual(result.map(item => item.id), [3]);
  assert.match(result[0].url, /beatmapsets\/30#osu\/3/);
});

test('les faiblesses donnent un bonus seulement sur des critères observables', () => {
  const speed = map(1, { bpm: 205 });
  const stamina = map(2, { length: 180 });
  const result = selectRecommendations([speed, stamina], { minStars: 4, maxStars: 5.5, weaknesses: ['Speed / BPM élevés', 'Stamina'] });
  assert.match(result.map(item => item.reason).join(' '), /205 BPM.*vitesse|3 min.*stamina/);
});

test('une seule difficulté est proposée par beatmapset', () => {
  const result = selectRecommendations([map(1), map(2, { setId: 10, stars: 4.9 })], { minStars: 4, maxStars: 5.5 });
  assert.equal(result.length, 1);
});
