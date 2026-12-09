import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { KycDocument } from './entities/kyc-document.entity';
import { KycReviewLog } from './entities/kyc-review-log.entity';
import { KycService } from './kyc.service';
import { KycController } from './kyc.controller';
import { FileStorageModule } from './file-storage.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [TypeOrmModule.forFeature([KycDocument, KycReviewLog]), MulterModule.register({}), UsersModule, FileStorageModule],
  controllers: [KycController],
  providers: [KycService],
  exports: [KycService, FileStorageModule],
})
export class KycModule {}
