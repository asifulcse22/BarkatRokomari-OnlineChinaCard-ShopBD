const DEFAULT_ADMIN_EMAILS = [
  'asifulcse22@gmail.com',
  'bkchinacardonlineshop2580@gmail.com',
  'mdhabib199487@gmail.com',
];

function getEnvValue(
  key: string,
  env?: Record<string, string | undefined>
): string {
  if (env && env[key]) return String(env[key]).trim();
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return String(process.env[key]).trim();
  }
  return '';
}

/**
 * Returns the normalized set of emails permitted to access the Admin Panel.
 * Uses ADMIN_EMAILS if configured; otherwise falls back to the owner, client,
 * and CLIENT_NOTIFY_EMAIL addresses.
 */
export function getAllowedAdminEmails(
  env?: Record<string, string | undefined>
): Set<string> {
  const configured = getEnvValue('ADMIN_EMAILS', env);
  const rawList = configured
    ? configured
    : [
        ...DEFAULT_ADMIN_EMAILS,
        getEnvValue('CLIENT_NOTIFY_EMAIL', env),
      ]
        .filter(Boolean)
        .join(',');

  const allowed = new Set<string>();
  for (const item of rawList.split(/[,;\s]+/)) {
    const email = item.trim().toLowerCase();
    if (email && email.includes('@')) {
      allowed.add(email);
    }
  }
  return allowed;
}

export function isAllowedAdminEmail(
  email: string | null | undefined,
  env?: Record<string, string | undefined>
): boolean {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  return getAllowedAdminEmails(env).has(normalized);
}

export function resolveEffectiveRole(
  email: string | null | undefined,
  env?: Record<string, string | undefined>
): 'admin' | 'customer' {
  return isAllowedAdminEmail(email, env) ? 'admin' : 'customer';
}
