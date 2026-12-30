// 3–15 chars, starts with a letter, ends with a letter/number; letters, numbers, . _ - allowed.
export const USERNAME_REGEX = /^[a-z][a-z0-9._-]{1,13}[a-z0-9]$/;

export const normalizeUsername = (value: string) =>
  value.replace(/^@+/, '').replace(/\s/g, '').toLowerCase();

export const getUsernameError = (value: string) => {
  if (!value) return null;
  if (value.length < 3) return 'At least 3 characters';
  if (value.length > 15) return 'Max 15 characters';
  if (!/^[a-z]/.test(value)) return 'Must start with a letter';
  if (!/^[a-z0-9._-]+$/.test(value)) return 'Only letters, numbers, . _ -';
  if (!/[a-z0-9]$/.test(value)) return 'Must end with a letter or number';
  return null;
};
