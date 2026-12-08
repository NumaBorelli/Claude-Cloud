// Turns status counts into BarList rows: ordered stages get the ordinal ramp
// (o4-n for four stages, o5-n for five), off-path states and unknown values are gray.
import { humanize } from './format.js';

export function stageRows(counts, stages, offStates = []) {
  const ramp = stages.length <= 4 ? 4 : 5;
  const offset = ramp - stages.length; // fewer stages use the darker end of the ramp
  const rows = stages.map((s, i) => ({ label: humanize(s), value: counts.get(s) || 0, cls: `o${ramp}-${i + 1 + Math.max(0, offset)}` }));
  const known = new Set([...stages, ...offStates]);
  const extras = [...counts.keys()].filter((k) => !known.has(k) && (counts.get(k) || 0) > 0);
  const off = [...offStates, ...extras].map((s, i) => ({
    label: humanize(s),
    value: counts.get(s) || 0,
    cls: 'muted',
    sep: i === 0,
  }));
  return [...rows, ...off];
}
