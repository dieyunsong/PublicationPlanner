import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluate, matches } from '../js/engine.js';
import { newSession, setValue } from '../js/state.js';

const config = JSON.parse(readFileSync(new URL('../config/config.json', import.meta.url)));

function sessionWith(values) {
  const s = newSession();
  for (const [path, v] of Object.entries(values)) setValue(s, path, v);
  return s;
}

test('condition operators: in, includesAny, all, any, set', () => {
  const s = sessionWith({
    'funding.funder': 'nih',
    'policy.repositories': ['institutional', 'subject'],
    'journal.title': 'J. Example'
  });
  assert.ok(matches({ field: 'funding.funder', in: ['nih', 'nsf'] }, s));
  assert.ok(!matches({ field: 'funding.funder', in: ['nsf'] }, s));
  assert.ok(matches({ field: 'policy.repositories', includesAny: ['subject'] }, s));
  assert.ok(!matches({ field: 'policy.repositories', includesAny: ['personal_website'] }, s));
  assert.ok(matches({ all: [{ field: 'funding.funder', in: ['nih'] }, { field: 'journal.title', set: true }] }, s));
  assert.ok(matches({ any: [{ field: 'funding.funder', in: ['nsf'] }, { field: 'journal.title', set: true }] }, s));
  assert.ok(!matches({ field: 'journal.publisher', set: true }, s));
});

test('NIH + publisher deposits to PMC → publisher-deposit-satisfies pathway', () => {
  const s = sessionWith({
    'funding.supported': 'yes',
    'funding.funder': 'nih',
    'policy.publisherDeposit': 'deposits_pmc'
  });
  const out = evaluate(config.rules.compliance, s);
  assert.ok(out.includes('pub_deposit_satisfies'));
  assert.ok(out.includes('deposit_pmc'));
  assert.ok(!out.includes('author_deposit_required'));
});

test('NIH + author responsible → author deposit via NIHMS', () => {
  const s = sessionWith({
    'funding.supported': 'yes',
    'funding.funder': 'nih',
    'policy.publisherDeposit': 'author_responsible'
  });
  const out = evaluate(config.rules.compliance, s);
  assert.ok(out.includes('author_deposit_required'));
  assert.ok(out.includes('deposit_nihms'));
});

test('undetermined decisive field for funded work → contact library', () => {
  const s = sessionWith({
    'funding.supported': 'yes',
    'funding.funder': 'nsf',
    'policy.aamSharing': 'couldnt_determine'
  });
  const out = evaluate(config.rules.compliance, s);
  assert.ok(out.includes('additional_action_required'));
  assert.ok(out.includes('contact_library'));
});

test('outputs are deduplicated and ordered by rule priority', () => {
  const rules = [
    { id: 'b', priority: 20, when: { field: 'funding.supported', in: ['yes'] }, outputs: ['second', 'shared'] },
    { id: 'a', priority: 10, when: { field: 'funding.supported', in: ['yes'] }, outputs: ['first', 'shared'] }
  ];
  const out = evaluate(rules, sessionWith({ 'funding.supported': 'yes' }));
  assert.deepEqual(out, ['first', 'shared', 'second']);
});

test('fully covered NU agreement → covered + confirm eligibility', () => {
  const s = sessionWith({
    'policy.charges': 'apc_required',
    'agreement.included': 'yes',
    'agreement.coverage': 'fully_covered'
  });
  const out = evaluate(config.rules.cost, s);
  assert.ok(out.includes('apc_fully_covered'));
  assert.ok(out.includes('confirm_eligibility'));
  assert.ok(out.includes('contact_library_before_paying'));
});

test('APC + no agreement + immediate AAM sharing → no-APC pathway', () => {
  const s = sessionWith({
    'policy.charges': 'apc_oa_only',
    'agreement.included': 'no',
    'policy.aamSharing': 'immediate_permitted'
  });
  const out = evaluate(config.rules.cost, s);
  assert.ok(out.includes('no_apc_pathway_via_aam'));
  assert.ok(out.includes('no_institutional_saving'));
  assert.ok(out.includes('contact_library_before_paying'));
});

test('no charges → no library-invoice warning', () => {
  const s = sessionWith({ 'policy.charges': 'no_charge' });
  const out = evaluate(config.rules.cost, s);
  assert.deepEqual(out, ['no_apc_identified']);
});
