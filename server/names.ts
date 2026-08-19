export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function displayName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function isValidPersonName(name: string): boolean {
  const value = displayName(name);
  return value.length >= 2 && value.length <= 80 && /^[\p{L}][\p{L} .'-]*$/u.test(value);
}

export function initials(name: string): string {
  const parts = displayName(name).split(' ').filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return displayName(name).slice(0, 2).toUpperCase() || '??';
}
