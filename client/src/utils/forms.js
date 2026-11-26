/** Display info for special adult forms (picked by the server from the owner's habits). */
export const FORMS = {
  'clean-coder': { label: 'Clean Coder', blurb: 'Solves the daily problem, day after day.', badge: 'bg-moss' },
  'night-owl': { label: 'Night Owl', blurb: 'Does its best work after 10pm.', badge: 'bg-plum' },
  debugger: { label: 'Debugger', blurb: 'Lives for fix: commits.', badge: 'bg-sky' },
};

export const formInfo = (form) => (form ? FORMS[form] ?? null : null);

/** "Biscuit evolved into a teen!" / "... into an adult: Night Owl!" */
export function evolutionText(name, evolution) {
  if (!evolution) return '';
  const form = formInfo(evolution.form);
  const article = evolution.to === 'adult' || evolution.to === 'egg' ? 'an' : 'a';
  return `${name} evolved into ${article} ${evolution.to}${form ? `: ${form.label}` : ''}!`;
}
