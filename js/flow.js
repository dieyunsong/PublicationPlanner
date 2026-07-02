// Flow router: resolves the next step from config + session (spec §4).
// The few session-dependent branches that can't be expressed as a static
// byValue map are named functions referenced from config as "fn:<name>".

import { getValue, setValue } from './state.js';

const FNS = {
  // After Module C: review the journal unless D was already completed
  // (entry 1 users reach C via the add-ons step, after finishing D).
  afterC(session) {
    return session.path.includes('D6') ? 'E' : 'D1';
  },
  // After Module D: compliance question → E; cost-only → F1; otherwise the
  // user is journal-shopping (entry 1) and gets the optional add-ons step.
  afterD(session) {
    if (session.plan.compliance) return 'E';
    if (session.plan.cost) return 'F1';
    return 'addons';
  },
  afterE(session) {
    return session.plan.cost ? 'F1' : 'G';
  },
  afterAddons(session) {
    if (session.plan.compliance) return 'C1';
    if (session.plan.cost) return 'F1';
    return 'G';
  }
};

export const KNOWN_FN_NAMES = Object.keys(FNS);

function resolveTarget(target, session) {
  if (target.startsWith('fn:')) return FNS[target.slice(3)](session);
  return target;
}

export function nextStepId(config, session, stepId) {
  const step = config.steps[stepId];
  if (!step || step.next == null) return null;
  const nx = step.next;
  if (typeof nx === 'string') return resolveTarget(nx, session);
  const value = step.field ? getValue(session, step.field) : undefined;
  const target = nx.byValue[value];
  return target == null ? null : resolveTarget(target, session);
}

/**
 * Apply option side effects ("set": {...}) for the current step's selected
 * value(s). Called when the user continues past a step.
 */
export function applySets(config, session, stepId) {
  const step = config.steps[stepId];
  if (!step || !step.options || !step.field) return;
  const value = getValue(session, step.field);
  const selected = Array.isArray(value) ? value : [value];
  for (const opt of step.options) {
    if (!opt.set || !selected.includes(opt.value)) continue;
    for (const [path, v] of Object.entries(opt.set)) setValue(session, path, v);
  }
}

/** Deep-link guard: only start, already-visited steps, and the current step. */
export function canEnter(config, session, stepId) {
  if (!config.steps[stepId]) return false;
  return stepId === 'start' || stepId === session.current || session.path.includes(stepId);
}

/**
 * "Step x of about y". The remaining length is an estimate: unanswered
 * byValue branches assume their first mapped target.
 */
export function progress(config, session) {
  const index = session.path.length + 1;
  const visited = new Set(session.path);
  let remaining = 0;
  let stepId = session.current;
  for (let i = 0; i < 30 && stepId; i++) {
    const step = config.steps[stepId];
    if (!step || step.type === 'summary') break;
    remaining += 1;
    visited.add(stepId);
    let nx = nextStepId(config, session, stepId);
    if (nx == null && step.next && step.next.byValue) {
      nx = resolveTarget(Object.values(step.next.byValue)[0], session);
    }
    if (nx == null || visited.has(nx)) break;
    stepId = nx;
  }
  return { index, total: index + remaining };
}
