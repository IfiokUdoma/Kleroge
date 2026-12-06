export function databaseOptions() {
  const production = process.env.NODE_ENV === 'production';
  const url = process.env.DATABASE_URL;
  const ca = process.env.DB_CA_CERT?.replace(/\\n/g, '\n');

  if (production && (!url || process.env.DB_SSL !== 'true')) {
    throw new Error('Production requires DATABASE_URL and DB_SSL=true.');
  }
  if (url && new URL(url).searchParams.size) {
    throw new Error('Set database TLS and pooling via environment variables. Use DATABASE_URL without query parameters.');
  }

  return {
    type: 'postgres' as const,
    ...(url ? { url } : {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || '5432'),
      username: process.env.DB_USERNAME || 'kleroge',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'kleroge_dev',
    }),
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true, ...(ca ? { ca } : {}) } : false as const,
    extra: {
      max: Number(process.env.DB_POOL_MAX || '10'),
      connectionTimeoutMillis: 5000,
      statement_timeout: 10000,
    },
  };
}
