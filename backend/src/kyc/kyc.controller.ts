import { BadRequestException, Controller, Get, Query, Param, Post, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { KycService } from './kyc.service';
import { KycDocumentType, IDENTITY_DOCUMENT_TYPES, ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } from './entities/kyc-enums';

const mkInterceptor = () => FileInterceptor('file', {
  storage: require('multer').memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_r: any, f: any, cb: any) => ALLOWED_MIME_TYPES.includes(f.mimetype) ? cb(null, true) : cb(new BadRequestException(`Type "${f.mimetype}" not allowed.`), false),
});

@ApiTags('kyc') @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Controller('kyc')
export class KycController {
  constructor(private readonly kycService: KycService) {}

  @Get('documents') async getDocs(@CurrentUser() u: { id: string }) { return this.kycService.getDocumentsForUser(u.id); }

  @Post('upload/identity') @ApiConsumes('multipart/form-data') @UseInterceptors(mkInterceptor())
  async uploadIdentity(@CurrentUser() u: { id: string }, @UploadedFile() f: Express.Multer.File,
    @Query('type') type: string = 'passport') {
    if (!IDENTITY_DOCUMENT_TYPES.some(value => value === type)) throw new BadRequestException('Choose a supported identity document.');
    if (!f) throw new BadRequestException('No file uploaded.');
    return this.kycService.uploadDocument({ userId: u.id, documentType: type as KycDocumentType, buffer: f.buffer, originalName: f.originalname, mimeType: f.mimetype, sizeBytes: f.size });
  }

  @Post('upload/address') @ApiConsumes('multipart/form-data') @UseInterceptors(mkInterceptor())
  async uploadAddress(@CurrentUser() u: { id: string }, @UploadedFile() f: Express.Multer.File) {
    if (!f) throw new BadRequestException('No file uploaded.');
    return this.kycService.uploadDocument({ userId: u.id, documentType: KycDocumentType.PROOF_OF_ADDRESS, buffer: f.buffer, originalName: f.originalname, mimeType: f.mimetype, sizeBytes: f.size });
  }

  @Post('submit') async submit(@CurrentUser() u: { id: string }) { await this.kycService.submitForReview(u.id); return { message: 'Submitted for review.' }; }

  @Get('documents/:id/file')
  async serveFile(@Param('id') id: string, @CurrentUser() u: { id: string; role: string }, @Res() res: Response) {
    const { buffer, mimeType } = await this.kycService.getDocumentFile(id, u.id, u.role === 'admin');
    res.setHeader('Content-Type', mimeType).setHeader('Content-Disposition', "inline").setHeader('Cache-Control', 'private, no-store').send(buffer);
  }

  @Get('log') async getLog(@CurrentUser() u: { id: string }) { return this.kycService.getReviewLog(u.id); }
}
