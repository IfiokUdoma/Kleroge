import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '../users/entities/user-enums';
import { KycService } from '../kyc/kyc.service';
import { PropertiesService } from '../properties/properties.service';

class ReviewKycDto {
  @IsIn(['approve', 'reject'])
  action: 'approve' | 'reject';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  rejectionReason?: string;
}

class ReviewPropertyDto {
  @IsIn(['approve', 'reject'])
  action: 'approve' | 'reject';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  rejectionReason?: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly kycService: KycService,
    private readonly propertiesService: PropertiesService,
  ) {}

  @Get('kyc/pending')
  async getPendingKyc() { return this.kycService.getPendingSubmissions(); }

  @Post('kyc/:userId/review')
  async reviewKyc(@Param('userId') userId: string, @Body() dto: ReviewKycDto, @CurrentUser() admin: { id: string }) {
    await this.kycService.reviewSubmission(userId, { adminId: admin.id, action: dto.action, rejectionReason: dto.rejectionReason });
    return { message: `KYC ${dto.action === 'approve' ? 'approved' : 'rejected'} for user ${userId}.` };
  }

  @Get('kyc/:userId/log')
  async getUserKycLog(@Param('userId') userId: string) { return this.kycService.getReviewLog(userId); }

  @Get('properties/pending')
  async getPendingProperties() { return this.propertiesService.getPendingListings(); }

  @Get('properties/:propertyId/documents/:index')
  async getDocument(@Param('propertyId', ParseUUIDPipe) propertyId: string, @Param('index') index: string, @Res() res: Response) {
    const { buffer, mimeType } = await this.propertiesService.serveDocument(propertyId, Number(index));
    res.setHeader('Content-Type', mimeType).setHeader('Content-Disposition', 'attachment')
      .setHeader('Cache-Control', 'private, no-store').send(buffer);
  }

  @Post('properties/:propertyId/review')
  async reviewProperty(@Param('propertyId') propertyId: string, @Body() dto: ReviewPropertyDto, @CurrentUser() admin: { id: string }) {
    if (dto.action === 'approve') {
      await this.propertiesService.approveProperty(propertyId, admin.id);
      return { message: `Property ${propertyId} approved and now live.` };
    } else {
      await this.propertiesService.rejectProperty(propertyId, admin.id, dto.rejectionReason ?? '');
      return { message: `Property ${propertyId} rejected.` };
    }
  }

  @Get('properties/:propertyId/history')
  async getPropertyHistory(@Param('propertyId') propertyId: string) { return this.propertiesService.getStatusHistory(propertyId); }
}
