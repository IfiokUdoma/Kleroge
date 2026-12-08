import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { DealAction, DealsService, Viewer } from './deals.service';

class ActionDto {
  @IsIn(['fund', 'sign', 'verify', 'request_release', 'release', 'freeze', 'unfreeze', 'note'])
  action: DealAction;

  @IsOptional() @IsString() @MaxLength(1000)
  note?: string;

  @IsOptional() @Matches(/^[a-f0-9]{64}$/)
  digest?: string;
}

@Controller('deals')
export class DealsController {
  constructor(private readonly deals: DealsService) {}

  @Get('availability')
  availability() { return { sandbox: this.deals.enabled() }; }

  @UseGuards(JwtAuthGuard) @Get()
  list(@CurrentUser() viewer: Viewer) { return this.deals.list(viewer); }

  @UseGuards(JwtAuthGuard) @Post('property/:id')
  begin(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: Viewer) { return this.deals.begin(id, viewer); }

  @UseGuards(JwtAuthGuard) @Get(':id')
  details(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: Viewer) { return this.deals.details(id, viewer); }

  @UseGuards(JwtAuthGuard) @Post(':id/action')
  act(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: Viewer, @Body() body: ActionDto) {
    return this.deals.act(id, viewer, body.action, body.note, body.digest);
  }

  @UseGuards(JwtAuthGuard) @Post(':id/agreement')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 } }))
  upload(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: Viewer, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Select a PDF agreement.');
    return this.deals.uploadAgreement(id, viewer, file.buffer);
  }

  @UseGuards(JwtAuthGuard) @Get(':id/signed-copy')
  async signed(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: Viewer, @Res() response: Response) {
    const buffer = await this.deals.signedCopy(id, viewer);
    response.setHeader('Cache-Control', 'private, no-store').attachment('sandbox-signed-agreement.pdf').send(buffer);
  }

  @UseGuards(JwtAuthGuard) @Get(':id/agreement')
  async download(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer: Viewer, @Res() response: Response) {
    const buffer = await this.deals.agreement(id, viewer);
    response.setHeader('Cache-Control', 'private, no-store').attachment('sandbox-agreement.pdf').send(buffer);
  }
}
