// Keep in sync with reminder-app/src/utils/username.ts
export const USERNAME_REGEX = /^[a-z][a-z0-9._-]{1,13}[a-z0-9]$/;
const MAX_USERNAME_LENGTH = 15;

export const normalizeUsername = (value: string) =>
  value.replace(/^@+/, '').replace(/\s/g, '').toLowerCase();

const toValidUsername = (value: string) => {
  const candidate = normalizeUsername(value)
    .slice(0, MAX_USERNAME_LENGTH)
    .replace(/[._-]+$/g, '');
  return USERNAME_REGEX.test(candidate) ? candidate : null;
};

const pushCandidate = (list: string[], seen: Set<string>, value: string) => {
  const candidate = toValidUsername(value);
  if (!candidate || seen.has(candidate)) return;
  seen.add(candidate);
  list.push(candidate);
};

/** Instagram/Snapchat-style alternatives for a taken handle. */
export const suggestUsernames = (username: string, name?: string) => {
  const year = String(new Date().getFullYear()).slice(-2);
  const stem = username.replace(/[._-]+$/g, '');
  const compact = stem.replace(/[._-]/g, '');
  const underscored = stem.replace(/[._-]+/g, '_');
  const dotted = stem.replace(/[._-]+/g, '.');
  const nameParts = (name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const first = nameParts[0] ?? compact;
  const last = nameParts[1] ?? '';

  const seen = new Set<string>([username]);
  const suggestions: string[] = [];
  const add = (value: string) => pushCandidate(suggestions, seen, value);

  add(`${compact}${year}`);
  add(`${compact}${10 + (stem.length % 89)}`);
  add(`${underscored}_${year}`);
  add(`${dotted}.${year}`);
  add(last ? `${first}.${last}` : `${first}.${year}`);
  add(last ? `${first}_${last}` : `${first}_${year}`);
  add(`${first}${last.slice(0, 1)}${year}`);
  add(`its.${compact}`);
  add(`the.${compact}`);
  add(`${compact}x`);
  add(`${underscored}1`);
  add(`${compact}${100 + (compact.charCodeAt(0) % 900)}`);

  let salt = 17;
  while (suggestions.length < 12 && salt < 400) {
    add(`${compact}${salt}`);
    add(`${underscored}_${salt}`);
    salt += 13;
  }

  return suggestions;
};
