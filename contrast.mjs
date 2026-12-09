const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const unit = value => Number.isFinite(value) && value >= 0 && value <= 1;
const own = (obj, key) => object(obj) && Object.hasOwn(obj, key);
const pathPattern = /^[^{}\r\n.]+(?:\.[^{}\r\n.]+)*$/u;
const pathOK = path => typeof path === 'string' && path.length <= 200 && pathPattern.test(path)
  && path.split('.').every(part => part.trim() === part && !/[\u0000-\u001f\u007f]/u.test(part));

function resolveToken(root, path, seen = new Set()) {
  if (!pathOK(path)) throw new Error('Expected a dot-delimited token path');
  if (seen.has(path) || seen.size >= 64) throw new Error('Circular or excessively deep token reference: ' + path);
  const stack = new Set(seen).add(path);
  let node = root;
  let type;
  for (const key of path.split('.')) {
    if (own(node, '$extends')) throw new Error('Group extension via $extends is unsupported: ' + path);
    if (own(node, '$type')) type = node.$type;
    if (!own(node, key)) throw new Error('Missing token: ' + path);
    node = node[key];
  }
  if (own(node, '$extends')) throw new Error('Group extension via $extends is unsupported: ' + path);
  if (own(node, '$type')) type = node.$type;
  if (!own(node, '$value') && own(node, '$root')) {
    node = node.$root;
    if (own(node, '$type')) type = node.$type;
  }
  if (!own(node, '$value')) throw new Error('Expected a token with $value: ' + path);
  const value = node.$value;
  if (typeof value === 'string' && value.startsWith('{') && value.endsWith('}')) {
    if (type !== undefined && type !== 'color') throw new Error('Expected a color token: ' + path);
    return resolveToken(root, value.slice(1, -1), stack);
  }
  if (type !== 'color' || !object(value) || value.colorSpace !== 'srgb' ||
      !Array.isArray(value.components) || value.components.length !== 3 || !value.components.every(unit) ||
      (own(value, 'alpha') && !unit(value.alpha))) {
    throw new Error('Expected a DTCG sRGB color with three numeric components and optional alpha: ' + path);
  }
  return { rgb: value.components.slice(), alpha: value.alpha ?? 1 };
}

function blend(top, base) {
  if (base.alpha !== 1) throw new Error('Cannot composite onto a non-opaque canvas');
  return { rgb: top.rgb.map((value, index) => value * top.alpha + base.rgb[index] * (1 - top.alpha)), alpha: 1 };
}

function luminance({ rgb }) {
  return rgb.reduce((total, v, i) => total + [0.2126, 0.7152, 0.0722][i] *
    (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
}

function contrast(root, check) {
  const front = resolveToken(root, check.foreground);
  let back = resolveToken(root, check.background);
  if (back.alpha !== 1) {
    if (!check.canvas) throw new Error('Translucent background requires an opaque canvas token');
    back = blend(back, resolveToken(root, check.canvas));
  } else if (check.canvas && resolveToken(root, check.canvas).alpha !== 1) {
    throw new Error('Canvas token must be opaque');
  }
  const a = luminance(blend(front, back));
  const b = luminance(back);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function compare(before, after, doc) {
  if (!object(before) || !object(after)) throw new Error('Token files must contain JSON objects');
  const checks = object(doc) ? doc.checks : null;
  if (!Array.isArray(checks) || checks.length < 1 || checks.length > 100) throw new Error('Provide 1–100 checks');
  const seen = new Set();
  return checks.map((c, i) => {
    if (!object(c) || !pathOK(c.foreground) || !pathOK(c.background) || (own(c, 'canvas') && !pathOK(c.canvas))) {
      throw new Error('Check ' + (i + 1) + ' needs foreground and background token paths (optional canvas)');
    }
    const min = own(c, 'minimum') ? c.minimum : 4.5;
    if (![3, 4.5, 7].includes(min)) throw new Error('Minimum must be 3, 4.5 or 7');
    const key = JSON.stringify([c.foreground, c.background, c.canvas, min]);
    if (seen.has(key)) throw new Error('Duplicate check at position ' + (i + 1));
    seen.add(key);
    const values = [before, after].map((file, j) => {
      try { return contrast(file, c); }
      catch (error) { throw new Error((j === 0 ? 'Before' : 'After') + ', check ' + (i + 1) + ': ' + error.message); }
    });
    const [old, current] = values;
    const regressed = old >= min && current < min;
    const status = regressed ? 'New failure' : current < min ? 'Already below minimum' : old < min ? 'Fixed' : 'Pass';
    return { foreground: c.foreground, background: c.background, canvas: c.canvas, min, old, current, regressed, status };
  });
}

const escaped = x => x.replace(/[&<>`|]/gu, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','`':'&#96;','|':'&#124;'}[ch]));
const token = path => '<code>' + escaped(path) + '</code>';
const showRatio = (value, min) => value < min && Number(value.toFixed(2)) >= min
  ? '< ' + min + ' (near threshold)'
  : value.toFixed(2);

export function markdown(rows) {
  const regressions = rows.filter(row => row.regressed).length;
  const lines = [
    '# Design token contrast diff',
    '',
    regressions + ' new failure(s) across ' + rows.length + ' configured pair(s).',
    '',
    '| Foreground × background | Before | After | Minimum | Result |',
    '| --- | ---: | ---: | ---: | --- |',
    ...rows.map(row => '| ' + token(row.foreground) + ' × ' + token(row.background) +
      (row.canvas ? ' on ' + token(row.canvas) : '') + ' | ' + showRatio(row.old, row.min) +
      ' | ' + showRatio(row.current, row.min) + ' | ' + row.min + ' | ' + row.status + ' |'),
    '',
    'Contrasts use the unrounded ratios. This is a check of declared token pairs, not an accessibility audit of the rendered UI.',
    '',
    '[WCAG contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [iXam color vision simulator](https://www.ixam.net/en/tools/color-vision-simulator/?utm_source=github&utm_medium=referral&utm_campaign=token_contrast_diff)',
    ''
  ];
  return lines.join('\n');
}
