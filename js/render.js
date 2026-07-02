// DOM rendering for every step type. One decision per screen; focus moves to
// the prompt heading and step changes are announced politely (spec §3, §11).

import { getValue, setValue } from './state.js';
import { evaluate } from './engine.js';
import { buildSummary, toPlainText } from './summary.js';
import { progress } from './flow.js';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined) node.setAttribute(k, v);
  }
  for (const child of children) node.appendChild(child);
  return node;
}

function resourceList(config, keys, title) {
  const items = keys.map((k) => config.resources[k]).filter(Boolean);
  if (!items.length) return null;
  return el('div', { class: 'link-list' }, [
    el('p', { class: 'link-list-title', text: title }),
    el('ul', {}, items.map((r) =>
      el('li', {}, [el('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', text: r.label })])
    ))
  ]);
}

function hintBox(step, strings) {
  if (!step.hint) return null;
  return el('div', { class: 'hint' }, [
    el('p', { class: 'hint-title', text: step.hint.title || strings.whereToFind }),
    el('ul', {}, step.hint.items.map((t) => el('li', { text: t })))
  ]);
}

function freeTextField(session, opt, onChange) {
  const input = el('input', {
    class: 'text-input',
    type: 'text',
    id: `free-${opt.value}`,
    value: getValue(session, opt.freeText.path) || '',
    oninput: (e) => { setValue(session, opt.freeText.path, e.target.value); onChange(); }
  });
  return el('div', { class: 'free-text field' }, [
    el('label', { for: `free-${opt.value}`, text: opt.freeText.label }),
    input
  ]);
}

/**
 * Render one step into `mount`. `ctx` = { config, session, onContinue, onBack }.
 * Returns nothing; Continue/Back call back into app.js.
 */
export function renderStep(mount, ctx, stepId) {
  const { config, session } = ctx;
  const step = config.steps[stepId];
  const strings = config.strings;
  mount.textContent = '';

  if (step.type === 'summary') return renderSummary(mount, ctx);

  const heading = el('h1', { class: 'prompt', id: 'prompt', tabindex: '-1', text: step.prompt });
  mount.appendChild(heading);
  if (step.help) mount.appendChild(el('p', { class: 'help', text: step.help }));
  const hint = hintBox(step, strings);
  if (hint) mount.appendChild(hint);
  if (step.resources) {
    const list = resourceList(config, step.resources, strings.resourcesTitle);
    if (list) mount.appendChild(list);
  }

  let isValid = () => true;
  const nav = { continueBtn: null };
  const refreshValidity = () => { nav.continueBtn.disabled = !isValid(); };

  if (step.type === 'single') renderSingle();
  else if (step.type === 'multi') renderMulti();
  else if (step.type === 'form') renderForm();
  else if (step.type === 'computed') renderComputed();

  const backBtn = el('button', {
    class: 'btn btn-ghost', type: 'button', text: strings.back, onclick: () => ctx.onBack()
  });
  const contBtn = el('button', {
    class: 'btn btn-primary', type: 'button', text: strings.continue, onclick: () => { if (isValid()) ctx.onContinue(); }
  });
  nav.continueBtn = contBtn;
  const navRow = el('div', { class: 'nav' });
  if (session.path.length) navRow.appendChild(backBtn);
  navRow.appendChild(contBtn);
  mount.appendChild(navRow);
  refreshValidity();

  const { index, total } = progress(config, session);
  const stepLabel = strings.stepOf.replace('{x}', index).replace('{y}', total);
  document.getElementById('step-indicator').textContent = stepLabel;
  document.getElementById('progress-fill').style.width = `${Math.round((index / total) * 100)}%`;
  document.getElementById('live').textContent = `${stepLabel}: ${step.prompt}`;
  heading.focus();

  function renderSingle() {
    isValid = () => getValue(session, step.field) != null;
    const group = el('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'prompt' });
    const dynamic = el('div', {});
    const rerenderDynamic = () => {
      dynamic.textContent = '';
      const selected = step.options.find((o) => o.value === getValue(session, step.field));
      if (selected && selected.resources) {
        const list = resourceList(config, selected.resources, strings.resourcesTitle);
        if (list) dynamic.appendChild(list);
      }
      if (selected && selected.freeText) {
        dynamic.appendChild(freeTextField(session, selected, () => {}));
      }
    };
    for (const opt of step.options) {
      const btn = el('button', {
        class: 'option-btn', type: 'button', role: 'radio',
        'aria-checked': String(getValue(session, step.field) === opt.value),
        onclick: () => {
          setValue(session, step.field, opt.value);
          for (const b of group.querySelectorAll('.option-btn')) {
            b.classList.remove('selected');
            b.setAttribute('aria-checked', 'false');
          }
          btn.classList.add('selected');
          btn.setAttribute('aria-checked', 'true');
          rerenderDynamic();
          refreshValidity();
        }
      });
      btn.appendChild(document.createTextNode(opt.label));
      if (opt.description) btn.appendChild(el('span', { class: 'option-desc', text: opt.description }));
      if (getValue(session, step.field) === opt.value) btn.classList.add('selected');
      group.appendChild(btn);
    }
    mount.appendChild(group);
    mount.appendChild(dynamic);
    rerenderDynamic();
  }

  function renderMulti() {
    isValid = () => (getValue(session, step.field) || []).length > 0;
    const group = el('div', { class: 'options', role: 'group', 'aria-labelledby': 'prompt' });
    const dynamic = el('div', {});
    const current = () => getValue(session, step.field) || [];
    const rerenderDynamic = () => {
      dynamic.textContent = '';
      for (const opt of step.options) {
        if (opt.freeText && current().includes(opt.value)) {
          dynamic.appendChild(freeTextField(session, opt, () => {}));
        }
      }
    };
    const cards = new Map();
    const syncCards = () => {
      for (const [value, { card, input }] of cards) {
        const on = current().includes(value);
        card.classList.toggle('selected', on);
        input.checked = on;
      }
    };
    for (const opt of step.options) {
      const input = el('input', {
        type: 'checkbox', value: opt.value,
        onchange: () => {
          let values = current().filter((v) => v !== opt.value);
          if (input.checked) {
            if (opt.exclusive) values = [opt.value];
            else values = [...values.filter((v) => !isExclusive(v)), opt.value];
          }
          setValue(session, step.field, values);
          syncCards();
          rerenderDynamic();
          refreshValidity();
        }
      });
      const card = el('label', { class: 'checkbox-card' }, [input, document.createTextNode(opt.label)]);
      cards.set(opt.value, { card, input });
      group.appendChild(card);
    }
    const isExclusive = (v) => Boolean((step.options.find((o) => o.value === v) || {}).exclusive);
    mount.appendChild(group);
    mount.appendChild(dynamic);
    syncCards();
    rerenderDynamic();
  }

  function renderForm() {
    isValid = () => step.fields.every((f) => {
      if (!f.required) return true;
      const v = getValue(session, f.path);
      return v != null && v !== '';
    });
    const wrap = el('div', { class: 'form-fields' });
    step.fields.forEach((f, i) => {
      const field = el('div', { class: 'field' });
      const id = `f-${f.path.replace(/\./g, '-')}`;
      if (f.kind === 'text') {
        const labelEl = el('label', { for: id, text: f.label + ' ' });
        if (!f.required) labelEl.appendChild(el('span', { class: 'optional', text: strings.optional }));
        field.appendChild(labelEl);
        field.appendChild(el('input', {
          class: 'text-input', type: 'text', id, placeholder: f.placeholder || '',
          value: getValue(session, f.path) || '',
          oninput: (e) => { setValue(session, f.path, e.target.value); refreshValidity(); }
        }));
      } else {
        field.appendChild(el('label', { id: `${id}-label`, text: f.label }));
        const group = el('div', { class: 'field-options', role: 'radiogroup', 'aria-labelledby': `${id}-label` });
        for (const opt of f.options) {
          const btn = el('button', {
            class: 'option-btn', type: 'button', role: 'radio',
            'aria-checked': String(getValue(session, f.path) === opt.value),
            text: opt.label,
            onclick: () => {
              setValue(session, f.path, opt.value);
              for (const b of group.querySelectorAll('.option-btn')) {
                b.classList.remove('selected');
                b.setAttribute('aria-checked', 'false');
              }
              btn.classList.add('selected');
              btn.setAttribute('aria-checked', 'true');
              refreshValidity();
            }
          });
          if (getValue(session, f.path) === opt.value) btn.classList.add('selected');
          group.appendChild(btn);
        }
        field.appendChild(group);
      }
      wrap.appendChild(field);
    });
    mount.appendChild(wrap);
  }

  function renderComputed() {
    const outputs = evaluate(config.rules[step.rulesKind], session);
    const target = step.rulesKind === 'compliance' ? 'derived.complianceOutputs' : 'derived.costOutputs';
    setValue(session, target, outputs);
    const texts = outputs.map((k) => config.outputs[step.rulesKind][k]).filter(Boolean);
    const list = el('div', { class: 'output-list' },
      texts.length
        ? texts.map((t) => el('div', { class: 'output-card', text: t }))
        : [el('div', { class: 'output-card', text: config.outputs[step.rulesKind].contact_library || strings.computedDisclaimer })]
    );
    mount.appendChild(list);
    mount.appendChild(el('p', { class: 'disclaimer', text: strings.computedDisclaimer }));
  }
}

export function renderSummary(mount, ctx) {
  const { config, session } = ctx;
  const strings = config.strings;
  mount.textContent = '';
  const model = buildSummary(config, session);

  const wrap = el('div', { class: 'summary' });
  const heading = el('h1', { class: 'prompt', id: 'prompt', tabindex: '-1', text: config.steps.G.prompt });
  wrap.appendChild(heading);

  if (!model.sections.length) {
    wrap.appendChild(el('p', { class: 'help', text: strings.summaryNoData }));
  }

  for (const section of model.sections) {
    const sec = el('section', { class: 'summary-section' });
    sec.appendChild(el('h2', { text: section.title }));
    if (section.kind === 'facts') {
      const dl = el('dl');
      for (const item of section.items) {
        dl.appendChild(el('dt', { text: item.label }));
        dl.appendChild(el('dd', { text: item.value }));
      }
      sec.appendChild(dl);
    } else {
      const ul = el('ul');
      for (const item of section.items) {
        ul.appendChild(el('li', { text: item.label ? `${item.label}: ${item.value}` : item.value }));
      }
      sec.appendChild(ul);
    }
    wrap.appendChild(sec);
  }

  if (model.nextSteps.length) {
    const sec = el('section', { class: 'summary-section' });
    sec.appendChild(el('h2', { text: 'Recommended Next Steps' }));
    sec.appendChild(el('ul', {}, model.nextSteps.map((t) => el('li', { text: t }))));
    wrap.appendChild(sec);
  }

  if (model.resources.length) {
    const sec = el('section', { class: 'summary-section' });
    sec.appendChild(el('h2', { text: 'Helpful Resources' }));
    sec.appendChild(el('ul', {}, model.resources.map((r) =>
      el('li', {}, [el('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', text: r.label })])
    )));
    wrap.appendChild(sec);
  }

  wrap.appendChild(el('p', { class: 'disclaimer', text: strings.summaryDisclaimer }));

  const copyBtn = el('button', {
    class: 'btn btn-ghost', type: 'button', text: strings.copy,
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(toPlainText(config, model));
        copyBtn.textContent = strings.copied;
        setTimeout(() => { copyBtn.textContent = strings.copy; }, 2000);
      } catch {
        copyBtn.textContent = 'Copy failed — select and copy manually';
      }
    }
  });
  const actions = el('div', { class: 'summary-actions' }, [
    el('button', { class: 'btn btn-primary', type: 'button', text: strings.print, onclick: () => window.print() }),
    copyBtn
  ]);
  wrap.appendChild(actions);
  mount.appendChild(wrap);

  document.getElementById('step-indicator').textContent = '';
  document.getElementById('progress-fill').style.width = '100%';
  document.getElementById('live').textContent = config.steps.G.prompt;
  heading.focus();
}

export function renderError(mount, messages, strings) {
  mount.textContent = '';
  mount.appendChild(el('h1', { class: 'prompt', text: 'Something went wrong' }));
  const box = el('div', { class: 'error-box' });
  box.appendChild(el('p', { text: (strings && strings.configError) || 'The configuration could not be loaded.' }));
  if (messages && messages.length) {
    box.appendChild(el('ul', {}, messages.map((m) => el('li', { text: m }))));
  }
  mount.appendChild(box);
}
