const test = require('node:test');
const assert = require('node:assert/strict');
const { ppGainTier } = require('../lib/tone.js');

test('ppGainTier respecte toutes les frontières de hype', () => {
  assert.equal(ppGainTier(0), 'none');
  assert.equal(ppGainTier(0.5), 'tiny');
  assert.equal(ppGainTier(1), 'small');
  assert.equal(ppGainTier(4.99), 'small');
  assert.equal(ppGainTier(5), 'impressed');
  assert.equal(ppGainTier(9.99), 'impressed');
  assert.equal(ppGainTier(10), 'hyped');
  assert.equal(ppGainTier(19.99), 'hyped');
  assert.equal(ppGainTier(20), 'huge');
  assert.equal(ppGainTier(50), 'huge');
  assert.equal(ppGainTier(50.01), 'unhinged');
});
