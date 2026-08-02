function selectRecommendations(candidates, options = {}) {
  const minStars = Number(options.minStars) || 4;
  const maxStars = Number(options.maxStars) || Math.max(minStars, 5.5);
  const target = (minStars + maxStars) / 2;
  const played = new Set((options.playedBeatmapIds || []).map(Number));
  const weaknesses = (options.weaknesses || []).map(value => String(value).toLowerCase());
  const wantsSpeed = weaknesses.some(value => /speed|bpm|double time/.test(value));
  const wantsStamina = weaknesses.some(value => /stamina|stream|deathstream/.test(value));
  const wantsTech = weaknesses.some(value => /tech|slider|finger|pattern/.test(value));

  return (candidates || [])
    .filter(map => map.id && map.setId && map.stars >= minStars && map.stars <= maxStars && !played.has(Number(map.id)))
    .map(map => {
      let score = 100 - Math.abs(Number(map.stars) - target) * 25 + Math.log10(Math.max(1, Number(map.playCount) || 1)) * 3;
      const reasons = [`${Number(map.stars).toFixed(2)}★ dans ta zone`];
      if (wantsSpeed && Number(map.bpm) >= 185) { score += 10; reasons.push(`${Math.round(map.bpm)} BPM pour travailler la vitesse`); }
      if (wantsStamina && Number(map.length) >= 120) { score += 10; reasons.push(`${Math.round(map.length / 60)} min pour la stamina`); }
      if (wantsTech && /tech|technical|slider|alt|control/i.test(`${map.version} ${map.tags || ''}`)) { score += 10; reasons.push('profil tech/finger control'); }
      if (reasons.length === 1) reasons.push(`${Math.round(map.bpm)} BPM`);
      return { ...map, reason: reasons.join(' · '), score };
    })
    .sort((a, b) => b.score - a.score)
    .filter((map, index, maps) => maps.findIndex(other => other.setId === map.setId) === index)
    .slice(0, Math.max(1, Math.min(12, Number(options.limit) || 6)))
    .map(({ score, tags, ...map }) => ({ ...map, url: `https://osu.ppy.sh/beatmapsets/${map.setId}#osu/${map.id}` }));
}

module.exports = { selectRecommendations };
