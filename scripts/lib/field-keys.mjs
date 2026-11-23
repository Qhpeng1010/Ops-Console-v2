export function normalizeFieldLabel(value) {
  return String(value || '').replace(/[\s：:]/gu, '').toLocaleLowerCase();
}

function hashLabel(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function asciiKey(value) {
  const words = value.split(/[^A-Za-z0-9]+/gu).filter(Boolean);
  if (!words.length || words.join('') !== value.replace(/[^A-Za-z0-9]/gu, '')) return '';
  return words.map((word, index) => {
    const normalized = word.toLocaleLowerCase();
    return index === 0 ? normalized : `${normalized[0].toLocaleUpperCase()}${normalized.slice(1)}`;
  }).join('');
}

export function stableFieldKey(label) {
  const normalized = normalizeFieldLabel(label);
  const readable = asciiKey(normalized);
  return readable || `custom_${hashLabel(normalized)}`;
}
