import test from 'node:test';
import assert from 'node:assert/strict';
import { newSession, getValue, setValue } from '../js/state.js';

test('newSession has the spec §6 shape plus routing fields', () => {
  const s = newSession();
  assert.equal(s.entryPoint, null);
  assert.deepEqual(s.path, []);
  assert.equal(s.current, 'start');
  assert.deepEqual(s.plan, { compliance: false, cost: false });
  assert.equal(s.funding.supported, null);
  assert.equal(s.funding.funder, null);
  assert.equal(s.journal.title, '');
  assert.equal(s.journal.model, null);
  assert.equal(s.policy.charges, null);
  assert.deepEqual(s.policy.repositories, []);
  assert.equal(s.agreement.included, null);
  assert.deepEqual(s.derived, { complianceOutputs: [], costOutputs: [] });
});

test('getValue and setValue navigate dot paths', () => {
  const s = newSession();
  setValue(s, 'policy.aamSharing', 'immediate_permitted');
  assert.equal(s.policy.aamSharing, 'immediate_permitted');
  assert.equal(getValue(s, 'policy.aamSharing'), 'immediate_permitted');
  assert.equal(getValue(s, 'nope.missing'), undefined);
});

test('setValue creates intermediate objects for new paths', () => {
  const s = newSession();
  setValue(s, 'misc.discovery', 'subject');
  assert.equal(getValue(s, 'misc.discovery'), 'subject');
});
