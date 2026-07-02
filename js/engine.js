// Declarative rules engine for Modules E and F3 (spec §7). Rules live in
// config so the library can tune them; every output key maps to hedged,
// advisory wording in config.outputs.

import { getValue } from './state.js';

export function matches(cond, session) {
  if (Array.isArray(cond.all)) return cond.all.every((c) => matches(c, session));
  if (Array.isArray(cond.any)) return cond.any.some((c) => matches(c, session));

  const value = getValue(session, cond.field);
  if (cond.set === true) {
    if (Array.isArray(value)) return value.length > 0;
    return value != null && value !== '';
  }
  if (Array.isArray(cond.in)) return cond.in.includes(value);
  if (Array.isArray(cond.includesAny)) {
    return Array.isArray(value) && cond.includesAny.some((v) => value.includes(v));
  }
  return false;
}

export function evaluate(rules, session) {
  const outputs = [];
  const ordered = [...rules].sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));
  for (const rule of ordered) {
    if (!matches(rule.when, session)) continue;
    for (const key of rule.outputs) {
      if (!outputs.includes(key)) outputs.push(key);
    }
  }
  return outputs;
}
