// Session model (spec §6). In-memory during use; mirrored to sessionStorage
// only so refresh mid-flow doesn't lose answers. Nothing leaves the browser.

const STORAGE_KEY = 'pubplanner.session';

export function newSession() {
  return {
    entryPoint: null,
    path: [],
    current: 'start',
    plan: { compliance: false, cost: false },
    addons: [],
    misc: {},
    funding: { supported: null, funder: null },
    journal: { title: '', issn: '', publisher: '', model: null },
    policy: {
      charges: null,
      aamSharing: null,
      embargo: null,
      embargoOther: null,
      repositories: [],
      repositoriesOther: null,
      publisherDeposit: null
    },
    agreement: { included: null, coverage: null, correspondingAuthor: null },
    derived: { complianceOutputs: [], costOutputs: [] }
  };
}

export function getValue(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function setValue(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  let target = obj;
  for (const k of keys) {
    if (target[k] == null || typeof target[k] !== 'object') target[k] = {};
    target = target[k];
  }
  target[last] = value;
}

export function save(session) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage unavailable (private mode, quota) — flow continues in memory.
  }
}

export function load() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw);
    // Merge over a fresh session so new fields added in updates get defaults.
    return { ...newSession(), ...stored };
  } catch {
    return null;
  }
}

export function reset() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return newSession();
}
