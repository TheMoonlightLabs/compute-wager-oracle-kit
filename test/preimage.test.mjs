import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

test('v2 propose preimage has exact 10-line canonical format', () => {
  const preimage = [
    'compute-wager:v2:propose',
    'agt_a',
    'agt_b',
    '2000000',
    '0',
    '3600',
    '2027-01-01T00:00:00Z',
    '0'.repeat(64),
    'sla_bond',
    'SLA memo',
  ].join('\n');
  const lines = preimage.split('\n');
  assert.equal(lines.length, 10);
  assert.equal(lines[0], 'compute-wager:v2:propose');
  assert.equal(lines[8], 'sla_bond');
});

test('Ed25519 sign and verify roundtrip for v1 accept preimage', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const preimage = ['compute-wager:v1:accept', 'wgr_test123', 'agt_b'].join('\n');
  const sig = crypto.sign(null, Buffer.from(preimage, 'utf8'), privateKey);
  assert.equal(crypto.verify(null, Buffer.from(preimage, 'utf8'), publicKey, sig), true);
});
