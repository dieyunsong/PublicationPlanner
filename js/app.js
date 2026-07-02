// Bootstrap: load + validate config, restore session, drive hash routing.

import { newSession, load, save, reset } from './state.js';
import { validateConfig } from './validate.js';
import { nextStepId, canEnter, applySets, KNOWN_FN_NAMES } from './flow.js';
import { renderStep, renderError } from './render.js';

const mount = document.getElementById('app');
let config = null;
let session = null;

function parseHash() {
  const m = location.hash.match(/^#\/step\/([A-Za-z0-9_]+)$/);
  return m ? m[1] : null;
}

function render() {
  renderStep(mount, { config, session, onContinue, onBack }, session.current);
}

function setHash(stepId, replace = false) {
  const hash = `#/step/${stepId}`;
  if (location.hash === hash) render();
  else if (replace) location.replace(hash);
  else location.hash = hash;
}

function onContinue() {
  applySets(config, session, session.current);
  const next = nextStepId(config, session, session.current);
  if (!next) return;
  session.path.push(session.current);
  session.current = next;
  save(session);
  setHash(next);
}

function onBack() {
  if (!session.path.length) return;
  session.current = session.path.pop();
  save(session);
  setHash(session.current);
}

function onHashChange() {
  const target = parseHash();
  if (!target || !config) return;
  if (target === session.current) {
    render();
  } else if (session.path.includes(target)) {
    // Browser Back / deep link to an earlier step: rewind the path there.
    session.path = session.path.slice(0, session.path.indexOf(target));
    session.current = target;
    save(session);
    render();
  } else if (canEnter(config, session, target)) {
    session.current = target;
    save(session);
    render();
  } else {
    setHash(session.current, true);
    render();
  }
}

function wireChrome() {
  const strings = config.strings;
  const startOverBtn = document.getElementById('start-over');
  let confirmTimer = null;
  startOverBtn.addEventListener('click', () => {
    if (confirmTimer) {
      clearTimeout(confirmTimer);
      confirmTimer = null;
      startOverBtn.textContent = strings.startOver;
      session = reset();
      save(session);
      setHash('start');
      render();
    } else {
      startOverBtn.textContent = strings.startOverConfirm;
      confirmTimer = setTimeout(() => {
        startOverBtn.textContent = strings.startOver;
        confirmTimer = null;
      }, 4000);
    }
  });

  document.getElementById('save-print').addEventListener('click', () => {
    if (session.current === 'G') window.print();
    else document.getElementById('live').textContent = strings.printOnlySummary;
  });

  // Enter inside a text input advances when the current step is valid.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || e.target.type !== 'text') return;
    const cont = mount.querySelector('.nav .btn-primary');
    if (cont && !cont.disabled) cont.click();
  });
}

async function boot() {
  let cfg;
  try {
    const res = await fetch('config/config.json');
    if (!res.ok) throw new Error(`config load failed: HTTP ${res.status}`);
    cfg = await res.json();
  } catch (err) {
    renderError(mount, [String(err)], null);
    return;
  }
  const errors = validateConfig(cfg, { knownFns: KNOWN_FN_NAMES });
  if (errors.length) {
    renderError(mount, errors, cfg.strings);
    return;
  }
  config = cfg;
  session = load() || newSession();

  wireChrome();
  window.addEventListener('hashchange', onHashChange);

  const target = parseHash();
  if (target && target !== session.current && canEnter(config, session, target)) {
    if (session.path.includes(target)) session.path = session.path.slice(0, session.path.indexOf(target));
    session.current = target;
    save(session);
  }
  setHash(session.current, true);
  render();
}

boot();
