// DOM builder. Strings always become text nodes, so content and AI output cannot inject markup.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

export const btn = (label, onclick, cls = '', props = {}) => h('button', { type: 'button', class: cls, onclick, ...props }, label);

export const de = (text, cls = '') => h('span', { lang: 'de', class: `de ${cls}` }, text);

export function arabic(text) {
  if (!text) return null;
  const line = h('p', { class: 'arabic', dir: 'rtl', lang: 'ar', hidden: true }, text);
  const toggle = btn('عربي', () => {
    line.hidden = !line.hidden;
    toggle.setAttribute('aria-expanded', String(!line.hidden));
  }, 'small', { 'aria-label': 'Show Arabic', 'aria-expanded': 'false' });
  return h('div', { class: 'arabic-box' }, toggle, line);
}

// Native append/replaceChildren print "null" and join arrays, so always go through these.
const clean = (children) => children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false);
export const add = (el, ...children) => el.append(...clean(children));
export const show = (el, ...children) => el.replaceChildren(...clean(children));
