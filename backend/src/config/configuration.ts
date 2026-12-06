import * as path from 'path';
export default () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  apiPrefix: process.env.API_PREFIX || 'api/v1',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3001',
  jwt: { accessSecret: process.env.JWT_ACCESS_SECRET || '', accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m', refreshSecret: process.env.JWT_REFRESH_SECRET || '', refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' },
  throttle: { ttl: parseInt(process.env.THROTTLE_TTL || '60', 10), limit: parseInt(process.env.THROTTLE_LIMIT || '100', 10) },
  storage: { uploadRoot: process.env.UPLOAD_ROOT || path.join(process.cwd(), 'uploads') },
});
