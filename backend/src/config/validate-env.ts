export function validateEnv(): void {
  if (process.env.NODE_ENV === 'production') {
    const access = process.env.JWT_ACCESS_SECRET ?? '';
    const refresh = process.env.JWT_REFRESH_SECRET ?? '';
    if (access.length < 32 || refresh.length < 32 || access === refresh || access.startsWith('replace_with_') || refresh.startsWith('replace_with_')) {
      throw new Error('Configure distinct access and refresh JWT secrets of at least 32 characters.');
    }
    if (!process.env.CORS_ORIGIN?.startsWith('https://')) {
      throw new Error('Set CORS_ORIGIN to the HTTPS frontend origin.');
    }
  }
  const missing = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'].filter(k => !process.env[k]?.trim());
  if (missing.length > 0) throw new Error(`Missing env vars: ${missing.join(', ')}. Copy .env.example to .env and fill in values.`);
}
