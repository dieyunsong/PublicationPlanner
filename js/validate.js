// Structural validation of config.json — a malformed config must fail loudly
// at load time, not mid-flow (spec §8).

const STEP_TYPES = ['single', 'multi', 'form', 'computed', 'summary'];
const RULE_KINDS = ['compliance', 'cost'];
const TOP_KEYS = ['strings', 'labels', 'outputs', 'rules', 'steps', 'resources', 'nextSteps', 'summaryResources'];

export function validateConfig(config, opts = {}) {
  const knownFns = new Set(opts.knownFns || []);
  const errors = [];

  if (!config || typeof config !== 'object') return ['config: not an object'];
  for (const key of TOP_KEYS) {
    if (!(key in config)) errors.push(`config: missing top-level key "${key}"`);
  }
  if (errors.length) return errors;

  const stepIds = new Set(Object.keys(config.steps));

  const checkTarget = (target, ctx) => {
    if (typeof target !== 'string') {
      errors.push(`${ctx}: target must be a step id string`);
    } else if (target.startsWith('fn:')) {
      if (!knownFns.has(target.slice(3))) errors.push(`${ctx}: unknown routing function "${target.slice(3)}"`);
    } else if (!stepIds.has(target)) {
      errors.push(`${ctx}: unknown step "${target}"`);
    }
  };

  for (const [id, step] of Object.entries(config.steps)) {
    const ctx = `steps.${id}`;
    if (step.id !== id) errors.push(`${ctx}: id "${step.id}" does not match key`);
    if (!STEP_TYPES.includes(step.type)) errors.push(`${ctx}: invalid type "${step.type}"`);
    if (typeof step.prompt !== 'string' || !step.prompt) errors.push(`${ctx}: prompt required`);

    if (step.type === 'single' || step.type === 'multi') {
      if (!step.field) errors.push(`${ctx}: field required for ${step.type} step`);
      if (!Array.isArray(step.options) || step.options.length === 0) {
        errors.push(`${ctx}: non-empty options array required`);
      } else {
        for (const opt of step.options) {
          if (!opt.value || !opt.label) errors.push(`${ctx}: every option needs value and label`);
          for (const key of opt.resources || []) {
            if (!(key in config.resources)) errors.push(`${ctx}: unknown resource key "${key}"`);
          }
        }
      }
    }

    if (step.type === 'form') {
      if (!Array.isArray(step.fields) || step.fields.length === 0) {
        errors.push(`${ctx}: non-empty fields array required`);
      } else {
        for (const f of step.fields) {
          if (!f.path || !f.label || !['text', 'select'].includes(f.kind)) {
            errors.push(`${ctx}: form fields need path, label, and kind text|select`);
          }
          if (f.kind === 'select' && (!Array.isArray(f.options) || !f.options.length)) {
            errors.push(`${ctx}: select field "${f.path}" needs options`);
          }
        }
      }
    }

    if (step.type === 'computed' && !RULE_KINDS.includes(step.rulesKind)) {
      errors.push(`${ctx}: computed step needs rulesKind of ${RULE_KINDS.join('|')}`);
    }

    for (const key of step.resources || []) {
      if (!(key in config.resources)) errors.push(`${ctx}: unknown resource key "${key}"`);
    }

    const nx = step.next;
    if (nx == null) {
      if (step.type !== 'summary') errors.push(`${ctx}: next required`);
    } else if (typeof nx === 'string') {
      checkTarget(nx, `${ctx}.next`);
    } else if (nx.byValue && typeof nx.byValue === 'object') {
      for (const [v, target] of Object.entries(nx.byValue)) checkTarget(target, `${ctx}.next.byValue.${v}`);
    } else {
      errors.push(`${ctx}.next: must be a step id, "fn:<name>", or {byValue: {...}}`);
    }
  }

  for (const kind of RULE_KINDS) {
    const outputs = config.outputs[kind] || {};
    const rules = config.rules[kind];
    if (!Array.isArray(rules)) {
      errors.push(`rules.${kind}: must be an array`);
      continue;
    }
    rules.forEach((rule, i) => {
      const ctx = `rules.${kind}[${rule.id || i}]`;
      if (!rule.when || typeof rule.when !== 'object') errors.push(`${ctx}: missing when condition`);
      else validateCond(rule.when, ctx, errors);
      if (!Array.isArray(rule.outputs) || !rule.outputs.length) errors.push(`${ctx}: non-empty outputs required`);
      for (const o of rule.outputs || []) {
        if (!(o in outputs)) errors.push(`${ctx}: unknown output key "${o}"`);
      }
    });
  }

  for (const [i, item] of (config.nextSteps || []).entries()) {
    if (!item.text) errors.push(`nextSteps[${i}]: text required`);
    if (item.when) validateCond(item.when, `nextSteps[${i}].when`, errors);
  }
  for (const [i, item] of (config.summaryResources || []).entries()) {
    if (!item.label || !item.url) errors.push(`summaryResources[${i}]: label and url required`);
    if (item.when) validateCond(item.when, `summaryResources[${i}].when`, errors);
  }

  return errors;
}

function validateCond(cond, ctx, errors) {
  if (Array.isArray(cond.all)) return cond.all.forEach((c, i) => validateCond(c, `${ctx}.all[${i}]`, errors));
  if (Array.isArray(cond.any)) return cond.any.forEach((c, i) => validateCond(c, `${ctx}.any[${i}]`, errors));
  if (typeof cond.field !== 'string') {
    errors.push(`${ctx}: condition needs field, all, or any`);
    return;
  }
  if (!Array.isArray(cond.in) && !Array.isArray(cond.includesAny) && cond.set !== true) {
    errors.push(`${ctx}: field condition needs "in", "includesAny", or "set": true`);
  }
}
