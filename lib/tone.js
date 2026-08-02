function ppGainTier(value) {
  const gain = Number(value) || 0;
  if (gain > 50) return 'unhinged';
  if (gain >= 20) return 'huge';
  if (gain >= 10) return 'hyped';
  if (gain >= 5) return 'impressed';
  if (gain >= 1) return 'small';
  if (gain >= 0.05) return 'tiny';
  return 'none';
}

module.exports = { ppGainTier };
