// Module G view-model (spec §5-G): only sections with data are rendered.
// Reuses the engine's condition matcher for conditional next steps/resources.

import { getValue } from './state.js';
import { matches } from './engine.js';

function label(config, path, value) {
  return (config.labels[path] && config.labels[path][value]) || value;
}

export function buildSummary(config, session) {
  const sections = [];

  const journalItems = [];
  if (session.journal.title) journalItems.push({ label: 'Title', value: session.journal.title });
  if (session.journal.issn) journalItems.push({ label: 'ISSN', value: session.journal.issn });
  if (session.journal.publisher) journalItems.push({ label: 'Publisher', value: session.journal.publisher });
  if (session.journal.model) {
    journalItems.push({ label: 'Publishing model', value: label(config, 'journal.model', session.journal.model) });
  }
  if (journalItems.length) sections.push({ title: 'Your Journal', kind: 'facts', items: journalItems });

  const funderItems = [];
  if (session.funding.supported) {
    funderItems.push({ label: 'Research funding', value: label(config, 'funding.supported', session.funding.supported) });
  }
  if (session.funding.funder) {
    funderItems.push({ label: 'Funder', value: label(config, 'funding.funder', session.funding.funder) });
  }
  if (funderItems.length) sections.push({ title: 'Your Funder', kind: 'facts', items: funderItems });

  const complianceItems = (session.derived.complianceOutputs || [])
    .map((key) => ({ value: config.outputs.compliance[key] || key }));
  if (session.policy.embargo && ['six_months', 'twelve_months', 'twelve_months_subscription', 'varies', 'other']
    .includes(session.policy.embargo)) {
    complianceItems.push({
      label: 'Embargo reported',
      value: session.policy.embargo === 'other' && session.policy.embargoOther
        ? session.policy.embargoOther
        : label(config, 'policy.embargo', session.policy.embargo)
    });
  }
  if ((session.policy.repositories || []).length) {
    const repos = session.policy.repositories
      .map((v) => (v === 'other' && session.policy.repositoriesOther
        ? session.policy.repositoriesOther
        : label(config, 'policy.repositories', v)))
      .join('; ');
    complianceItems.push({ label: 'Permitted repositories reported', value: repos });
  }
  if ((session.derived.complianceOutputs || []).length) {
    sections.push({ title: 'Compliance Summary', kind: 'outputs', items: complianceItems });
  }

  const costItems = (session.derived.costOutputs || [])
    .map((key) => ({ value: config.outputs.cost[key] || key }));
  if (session.policy.charges && !costItems.length) {
    costItems.push({ label: 'Charges reported', value: label(config, 'policy.charges', session.policy.charges) });
  }
  if (session.agreement.included) {
    costItems.push({ label: 'Northwestern agreement', value: label(config, 'agreement.included', session.agreement.included) });
  }
  if ((session.derived.costOutputs || []).length || session.agreement.included || session.policy.charges) {
    if (costItems.length) sections.push({ title: 'Publication Cost Summary', kind: 'outputs', items: costItems });
  }

  const nextSteps = (config.nextSteps || [])
    .filter((item) => !item.when || matches(item.when, session))
    .map((item) => item.text);

  const resources = (config.summaryResources || [])
    .filter((item) => !item.when || matches(item.when, session))
    .map((item) => ({ label: item.label, url: item.url }));

  return { sections, nextSteps: sections.length ? nextSteps : [], resources };
}

export function toPlainText(config, model) {
  const lines = ['Publication Planning Summary', '============================', ''];
  for (const section of model.sections) {
    lines.push(section.title, '-'.repeat(section.title.length));
    for (const item of section.items) {
      lines.push(item.label ? `${item.label}: ${item.value}` : `- ${item.value}`);
    }
    lines.push('');
  }
  if (model.nextSteps.length) {
    lines.push('Recommended Next Steps', '----------------------');
    for (const t of model.nextSteps) lines.push(`- ${t}`);
    lines.push('');
  }
  if (model.resources.length) {
    lines.push('Helpful Resources', '-----------------');
    for (const r of model.resources) lines.push(`- ${r.label}: ${r.url}`);
    lines.push('');
  }
  lines.push(config.strings.summaryDisclaimer);
  return lines.join('\n');
}
