import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig } from '../js/validate.js';

const KNOWN_FNS = ['afterC', 'afterD', 'afterE', 'afterAddons'];

function makeConfig() {
  return {
    meta: { title: 'Test', version: '0' },
    strings: { continue: 'Continue' },
    labels: { 'funding.supported': { yes: 'Yes' } },
    outputs: {
      compliance: { contact_library: 'Contact the library.' },
      cost: { apc_applies: 'An APC appears to apply.' }
    },
    rules: {
      compliance: [
        { id: 'r1', priority: 10, when: { field: 'funding.supported', in: ['yes'] }, outputs: ['contact_library'] }
      ],
      cost: [
        { id: 'c1', priority: 10, when: { field: 'policy.charges', in: ['apc_required'] }, outputs: ['apc_applies'] }
      ]
    },
    resources: { jane: { label: 'JANE', url: 'https://example.org' } },
    nextSteps: [{ text: 'Do a thing.' }],
    summaryResources: [{ label: 'Library', url: 'https://example.org' }],
    steps: {
      start: {
        id: 'start', module: 'Start', type: 'single', field: 'entryPoint',
        prompt: 'What would you like help with today?',
        options: [{ value: '1', label: 'One' }],
        next: { byValue: { '1': 'C1' } }
      },
      C1: {
        id: 'C1', module: 'C', type: 'single', field: 'funding.supported',
        prompt: 'Funded?',
        options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }],
        next: { byValue: { yes: 'E', no: 'fn:afterC' } }
      },
      E: { id: 'E', module: 'E', type: 'computed', rulesKind: 'compliance', prompt: 'Pathway', next: 'G' },
      G: { id: 'G', module: 'G', type: 'summary', prompt: 'Summary' }
    }
  };
}

test('valid config produces no errors', () => {
  assert.deepEqual(validateConfig(makeConfig(), { knownFns: KNOWN_FNS }), []);
});

test('missing top-level key is reported', () => {
  const cfg = makeConfig();
  delete cfg.steps;
  const errors = validateConfig(cfg, { knownFns: KNOWN_FNS });
  assert.ok(errors.some((e) => e.includes('steps')), errors.join('; '));
});

test('next referencing unknown step is reported', () => {
  const cfg = makeConfig();
  cfg.steps.E.next = 'NOPE';
  const errors = validateConfig(cfg, { knownFns: KNOWN_FNS });
  assert.ok(errors.some((e) => e.includes('NOPE')), errors.join('; '));
});

test('byValue target referencing unknown step is reported', () => {
  const cfg = makeConfig();
  cfg.steps.start.next.byValue['1'] = 'MISSING';
  const errors = validateConfig(cfg, { knownFns: KNOWN_FNS });
  assert.ok(errors.some((e) => e.includes('MISSING')), errors.join('; '));
});

test('unknown fn: target is reported', () => {
  const cfg = makeConfig();
  cfg.steps.C1.next.byValue.no = 'fn:afterZ';
  const errors = validateConfig(cfg, { knownFns: KNOWN_FNS });
  assert.ok(errors.some((e) => e.includes('afterZ')), errors.join('; '));
});

test('rule referencing unknown output key is reported', () => {
  const cfg = makeConfig();
  cfg.rules.compliance[0].outputs.push('ghost_output');
  const errors = validateConfig(cfg, { knownFns: KNOWN_FNS });
  assert.ok(errors.some((e) => e.includes('ghost_output')), errors.join('; '));
});

test('select step without options is reported', () => {
  const cfg = makeConfig();
  delete cfg.steps.C1.options;
  const errors = validateConfig(cfg, { knownFns: KNOWN_FNS });
  assert.ok(errors.some((e) => e.includes('C1')), errors.join('; '));
});

test('computed step without a valid rulesKind is reported', () => {
  const cfg = makeConfig();
  cfg.steps.E.rulesKind = 'bogus';
  const errors = validateConfig(cfg, { knownFns: KNOWN_FNS });
  assert.ok(errors.some((e) => e.includes('rulesKind')), errors.join('; '));
});
