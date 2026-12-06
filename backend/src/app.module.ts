import { HealthController } from './common/health.controller';
import { DealsController } from './deals/deals.controller';
import { DealsService } from './deals/deals.service';
import { databaseOptions } from './config/database-options';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import configuration from './config/configuration';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { KycModule } from './kyc/kyc.module';
import { AdminModule } from './admin/admin.module';
import { PropertiesModule } from './properties/properties.module';
import { User } from './users/entities/user.entity';
import { RefreshToken } from './auth/entities/refresh-token.entity';
import { KycDocument } from './kyc/entities/kyc-document.entity';
import { KycReviewLog } from './kyc/entities/kyc-review-log.entity';
import { Property } from './properties/entities/property.entity';
import { PropertyStatusHistory } from './properties/entities/property-status-history.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [{ ttl: config.get<number>('throttle.ttl')! * 1000, limit: config.get<number>('throttle.limit')! }],
      }),
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...databaseOptions(),
        entities: [User, RefreshToken, KycDocument, KycReviewLog, Property, PropertyStatusHistory],
        synchronize: false,
        autoLoadEntities: true,
      }),
    }),
    AuthModule,
    UsersModule,
    KycModule,
    AdminModule,
    PropertiesModule,
  ],
  controllers: [DealsController, HealthController],
  providers: [
    DealsService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
