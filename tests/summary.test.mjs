import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSummary, toPlainText } from '../js/summary.js';
import { newSession, setValue } from '../js/state.js';

const config = JSON.parse(readFileSync(new URL('../config/config.json', import.meta.url)));

function sessionWith(values) {
  const s = newSession();
  for (const [path, v] of Object.entries(values)) setValue(s, path, v);
  return s;
}

function sectionTitles(model) {
  return model.sections.map((sec) => sec.title);
}

test('cost-only session omits funder and compliance sections', () => {
  const s = sessionWith({
    'entryPoint': '3',
    'plan.cost': true,
    'journal.title': 'Journal of Example Studies',
    'journal.publisher': 'Example Press',
    'journal.model': 'hybrid',
    'policy.charges': 'apc_required',
    'agreement.included': 'no',
    'derived.costOutputs': ['apc_applies', 'no_institutional_saving', 'contact_library_before_paying']
  });
  const model = buildSummary(config, s);
  const titles = sectionTitles(model);
  assert.ok(titles.includes('Your Journal'));
  assert.ok(titles.includes('Publication Cost Summary'));
  assert.ok(!titles.includes('Your Funder'));
  assert.ok(!titles.includes('Compliance Summary'));
});

test('full session renders journal, funder, compliance, and cost sections', () => {
  const s = sessionWith({
    'entryPoint': '2',
    'plan.compliance': true,
    'plan.cost': true,
    'funding.supported': 'yes',
    'funding.funder': 'nih',
    'journal.title': 'Journal of Example Studies',
    'journal.issn': '1234-5678',
    'journal.publisher': 'Example Press',
    'journal.model': 'oa',
    'policy.charges': 'apc_required',
    'agreement.included': 'yes',
    'agreement.coverage': 'fully_covered',
    'derived.complianceOutputs': ['pub_deposit_satisfies', 'deposit_pmc'],
    'derived.costOutputs': ['apc_applies', 'apc_fully_covered']
  });
  const model = buildSummary(config, s);
  const titles = sectionTitles(model);
  for (const t of ['Your Journal', 'Your Funder', 'Compliance Summary', 'Publication Cost Summary']) {
    assert.ok(titles.includes(t), `missing section ${t}`);
  }
});

test('enum values render as human-readable labels', () => {
  const s = sessionWith({
    'funding.supported': 'yes',
    'funding.funder': 'nih',
    'journal.title': 'J. Example',
    'journal.publisher': 'Example Press',
    'journal.model': 'hybrid'
  });
  const model = buildSummary(config, s);
  const flat = JSON.stringify(model);
  assert.ok(flat.includes('NIH (National Institutes of Health)'));
  assert.ok(flat.includes('Hybrid (subscription with an open-access option)'));
  assert.ok(!flat.includes('"hybrid"'));
});

test('compliance outputs are rendered as their hedged config texts', () => {
  const s = sessionWith({
    'funding.supported': 'yes',
    'funding.funder': 'nih',
    'derived.complianceOutputs': ['pub_deposit_satisfies']
  });
  const model = buildSummary(config, s);
  const compliance = model.sections.find((sec) => sec.title === 'Compliance Summary');
  assert.ok(compliance.items.some((it) => it.value.includes('appears to satisfy')));
});

test('next steps and resources are filtered by conditions', () => {
  const s = sessionWith({
    'plan.cost': true,
    'journal.title': 'J. Example'
  });
  const model = buildSummary(config, s);
  assert.ok(model.nextSteps.some((t) => t.includes('author guidelines')));
  assert.ok(model.nextSteps.some((t) => t.includes('agreement eligibility')));
  assert.ok(!model.nextSteps.some((t) => t.includes('PMC deposit')));
  assert.ok(model.resources.some((r) => r.label.includes('Ask a Librarian')));
  assert.ok(!model.resources.some((r) => r.label.includes('NIH Public Access')));
});

test('plain-text export contains title, journal, and next steps', () => {
  const s = sessionWith({
    'journal.title': 'Journal of Example Studies',
    'journal.publisher': 'Example Press',
    'journal.model': 'oa'
  });
  const text = toPlainText(config, buildSummary(config, s));
  assert.ok(text.includes('Publication Planning Summary'));
  assert.ok(text.includes('Journal of Example Studies'));
  assert.ok(text.includes('Recommended Next Steps'));
});

test('empty session yields no data sections', () => {
  const model = buildSummary(config, newSession());
  assert.equal(model.sections.length, 0);
});
