import { databaseOptions } from '../config/database-options';
import { DataSource } from 'typeorm';
import { join } from 'node:path';
import * as dotenv from 'dotenv';
import { User } from '../users/entities/user.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { KycDocument } from '../kyc/entities/kyc-document.entity';
import { KycReviewLog } from '../kyc/entities/kyc-review-log.entity';
import { Property } from '../properties/entities/property.entity';
import { PropertyStatusHistory } from '../properties/entities/property-status-history.entity';

dotenv.config();

export const AppDataSource = new DataSource({
  ...databaseOptions(),
  entities: [User, RefreshToken, KycDocument, KycReviewLog, Property, PropertyStatusHistory],
  migrations: [join(__dirname, 'migrations', __filename.endsWith('.ts') ? '*.ts' : '*.js')],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});
