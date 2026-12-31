export const COUPLE = {
  name1: 'Sarai',
  name2: 'Ricardo',
  startDate: new Date(Date.UTC(2026, 1, 7, 19, 45, 0)), // 7 feb 2026 16:45 Chile (UTC-3) → UTC
} as const;

export const USER_EMAIL_MAP: Record<string, string> = {
  'ricardoskypoblete@gmail.com': 'Ricardo',
  'saraijara3768@gmail.com': 'Sarai',
};
