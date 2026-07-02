import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextStepId, canEnter, progress, applySets, KNOWN_FN_NAMES } from '../js/flow.js';
import { validateConfig } from '../js/validate.js';
import { newSession, setValue } from '../js/state.js';

const config = JSON.parse(readFileSync(new URL('../config/config.json', import.meta.url)));

test('shipped config validates against the flow router fn names', () => {
  assert.deepEqual(validateConfig(config, { knownFns: KNOWN_FN_NAMES }), []);
});

/** Walk the flow from `start`, answering from the answers map; return visited ids. */
function walk(answers) {
  const session = newSession();
  const visited = [];
  let stepId = 'start';
  for (let i = 0; i < 30 && stepId; i++) {
    visited.push(stepId);
    const step = config.steps[stepId];
    if (step.type === 'summary') break;
    const answer = answers[stepId];
    if (answer !== undefined && step.field) setValue(session, step.field, answer);
    // apply option side effects (plan flags) like the renderer does on Continue
    applySets(config, session, stepId);
    session.path.push(stepId);
    stepId = nextStepId(config, session, stepId);
    session.current = stepId;
  }
  return { visited, session };
}

test('entry 2 (compliance): start → C1 → C2 → D1..D6 → E → G', () => {
  const { visited } = walk({
    start: '2', C1: 'yes', C2: 'nih',
    D2: 'apc_required', D3: 'immediate_permitted', D4: 'none',
    D5: ['institutional'], D6: 'deposits_pmc'
  });
  assert.deepEqual(visited, ['start', 'C1', 'C2', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'E', 'G']);
});

test('entry 2 with no funding skips C2 and still reviews the journal', () => {
  const { visited } = walk({
    start: '2', C1: 'no',
    D2: 'no_charge', D3: 'immediate_permitted', D4: 'none',
    D5: ['institutional'], D6: 'deposits_pmc'
  });
  assert.ok(!visited.includes('C2'));
  assert.deepEqual(visited.slice(0, 3), ['start', 'C1', 'D1']);
  assert.ok(visited.includes('E') && visited.at(-1) === 'G');
});

test('entry 3 (costs): D → F1(no) skips F2, hits F3 → G', () => {
  const { visited } = walk({
    start: '3',
    D2: 'apc_required', D3: 'after_embargo', D4: 'twelve_months',
    D5: ['institutional'], D6: 'author_responsible',
    F1: 'no'
  });
  assert.deepEqual(visited.slice(0, 2), ['start', 'D1']);
  assert.ok(visited.includes('F1') && !visited.includes('F2a') && visited.includes('F3'));
  assert.ok(!visited.includes('E'));
  assert.equal(visited.at(-1), 'G');
});

test('entry 3 with agreement included goes through F2a and F2b', () => {
  const { visited } = walk({
    start: '3',
    D2: 'apc_required', D3: 'after_embargo', D4: 'twelve_months',
    D5: ['institutional'], D6: 'author_responsible',
    F1: 'yes', F2a: 'fully_covered', F2b: 'nu_required'
  });
  const i = visited.indexOf('F1');
  assert.deepEqual(visited.slice(i, i + 4), ['F1', 'F2a', 'F2b', 'F3']);
});

test('entry 1: A1 → A2(no) → B; B compliance topic routes to C1 then D then E', () => {
  const { visited } = walk({
    start: '1', A1: 'title_abstract', A2: 'no', B: 'compliance',
    C1: 'yes', C2: 'nsf',
    D2: 'apc_required', D3: 'immediate_permitted', D4: 'none',
    D5: ['institutional'], D6: 'author_responsible'
  });
  assert.deepEqual(visited.slice(0, 5), ['start', 'A1', 'A2', 'B', 'C1']);
  assert.ok(visited.includes('E'));
  assert.equal(visited.at(-1), 'G');
});

test('entry 1 with journal identified: D then addons; both addons splice C→E then F', () => {
  const { visited } = walk({
    start: '1', A1: 'subject', A2: 'yes',
    D2: 'apc_required', D3: 'immediate_permitted', D4: 'none',
    D5: ['institutional'], D6: 'deposits_pmc',
    addons: ['compliance', 'cost'],
    C1: 'yes', C2: 'nih',
    F1: 'yes', F2a: 'fully_covered', F2b: 'nu_required'
  });
  const a = visited.indexOf('addons');
  assert.ok(a > visited.indexOf('D6'));
  // after addons: C1 → C2 → (D already done) → E → F1 ... → G
  assert.deepEqual(visited.slice(a, a + 4), ['addons', 'C1', 'C2', 'E']);
  assert.ok(visited.indexOf('F1') > visited.indexOf('E'));
  assert.equal(visited.at(-1), 'G');
});

test('entry 1 addons "none" goes straight to summary', () => {
  const { visited } = walk({
    start: '1', A1: 'subject', A2: 'yes',
    D2: 'no_charge', D3: 'immediate_permitted', D4: 'none',
    D5: ['institutional'], D6: 'deposits_pmc',
    addons: ['none']
  });
  const a = visited.indexOf('addons');
  assert.deepEqual(visited.slice(a), ['addons', 'G']);
});

test('canEnter permits start, visited steps, and current; rejects deep-linked future steps', () => {
  const session = newSession();
  assert.ok(canEnter(config, session, 'start'));
  assert.ok(!canEnter(config, session, 'E'));
  session.path = ['start', 'C1'];
  session.current = 'C2';
  assert.ok(canEnter(config, session, 'C1'));
  assert.ok(canEnter(config, session, 'C2'));
  assert.ok(!canEnter(config, session, 'G'));
});

test('progress reports a sane position and total', () => {
  const session = newSession();
  const p0 = progress(config, session);
  assert.equal(p0.index, 1);
  assert.ok(p0.total >= 2 && p0.total <= 20, `total was ${p0.total}`);
  session.path = ['start', 'C1', 'C2'];
  session.current = 'D1';
  setValue(session, 'entryPoint', '2');
  setValue(session, 'plan.compliance', true);
  const p = progress(config, session);
  assert.equal(p.index, 4);
  assert.ok(p.total >= p.index, `total ${p.total} < index ${p.index}`);
});
