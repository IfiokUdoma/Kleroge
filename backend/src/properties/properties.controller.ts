import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Put,
  Param, ParseUUIDPipe, Patch, Post, Query, Res,
  UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { UserRole } from '../users/entities/user-enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PropertiesService } from './properties.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } from '../kyc/entities/kyc-enums';

const imageInterceptor = FileInterceptor('file', {
  storage: require('multer').memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req: any, file: any, cb: any) => {
    const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
    imageTypes.includes(file.mimetype) ? cb(null, true) : cb(new BadRequestException('Images only: JPG, PNG, WEBP.'), false);
  },
});

const docInterceptor = FileInterceptor('file', {
  storage: require('multer').memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req: any, file: any, cb: any) => {
    ALLOWED_MIME_TYPES.includes(file.mimetype) ? cb(null, true) : cb(new BadRequestException('JPG, PNG, WEBP, or PDF only.'), false);
  },
});

@ApiTags('properties')
@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  /** Public: browse approved listings */
  @Get()
  async getListings(
    @Query('q') q?: string,
    @Query('page') pageQuery?: string,
    @Query('currency') currency?: string,
    @Query('country') country?: string,
    @Query('city') city?: string,
    @Query('type') propertyType?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
  ) {
    const page = pageQuery ? Number(pageQuery) : 1;
    if (!Number.isSafeInteger(page) || page < 1 || page > 1000) throw new BadRequestException('Select a valid result page.');
    const prices = [minPrice, maxPrice].filter((price): price is string => !!price).map(Number);
    if (prices.some(price => !Number.isFinite(price) || price < 0) || (prices.length === 2 && prices[0] > prices[1])) {
      throw new BadRequestException('Enter a valid price range.');
    }
    if (prices.length && !currency) throw new BadRequestException('Select a currency to filter by price.');
    return this.propertiesService.getApprovedListings({ q, currency, page,
      country, city, propertyType,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.BUYER)
  @Get('buyer/saved')
  listSaved(@CurrentUser() buyer: { id: string }) {
    return this.propertiesService.listSaved(buyer.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.BUYER)
  @Put('buyer/saved/:id') @HttpCode(204)
  saveListing(@CurrentUser() buyer: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.propertiesService.saveForBuyer(buyer.id, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.BUYER)
  @Delete('buyer/saved/:id') @HttpCode(204)
  removeSaved(@CurrentUser() buyer: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.propertiesService.removeSaved(buyer.id, id);
  }

  /** Public: single listing detail */
  @Get(':id')
  async getListing(@Param('id', ParseUUIDPipe) id: string) {
    return this.propertiesService.getPublicListing(id);
  }

  /** Public: serve property image */
  @Get(':id/images/:index')
  async getImage(@Param('id', ParseUUIDPipe) id: string, @Param('index') index: string, @Res() res: Response) {
    const { buffer, mimeType } = await this.propertiesService.serveImage(id, Number(index));
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(buffer);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/preview')
  getPreview(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: { id: string }) {
    return this.propertiesService.getOwnedListing(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/preview/images/:index')
  async getPreviewImage(@Param('id', ParseUUIDPipe) id: string, @Param('index') index: string,
    @CurrentUser() user: { id: string; role: string }, @Res() res: Response) {
    const { buffer, mimeType } = await this.propertiesService.serveImage(id, Number(index), user);
    res.setHeader('Content-Type', mimeType).setHeader('Cache-Control', 'private, no-store').send(buffer);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  editListing(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: { id: string }, @Body() dto: CreatePropertyDto) {
    return this.propertiesService.editListing(id, user.id, dto);
  }

  /** Seller: create draft listing */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post()
  async createListing(@CurrentUser() user: { id: string }, @Body() dto: CreatePropertyDto) {
    return this.propertiesService.createListing(user.id, dto);
  }

  /** Seller: upload image to listing */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id/images')
  @UseInterceptors(imageInterceptor)
  async uploadImage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No image uploaded.');
    return this.propertiesService.uploadPropertyImage(id, user.id, file.buffer, file.originalname, file.mimetype);
  }

  /** Seller: upload ownership document */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id/documents')
  @UseInterceptors(docInterceptor)
  async uploadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No document uploaded.');
    return this.propertiesService.uploadPropertyDocument(id, user.id, file.buffer, file.originalname);
  }

  /** Seller: submit listing for admin approval */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch(':id/submit')
  async submitListing(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: { id: string }) {
    return this.propertiesService.submitForApproval(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/withdraw')
  withdraw(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: { id: string }) {
    return this.propertiesService.withdrawForEditing(id, user.id);
  }

  /** Seller: delist property */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch(':id/delist')
  async delistListing(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: { id: string }) {
    return this.propertiesService.delistProperty(id, user.id);
  }

  /** Seller: get own listings */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('seller/my-listings')
  async getMyListings(@CurrentUser() user: { id: string }) {
    return this.propertiesService.getSellerListings(user.id);
  }

  /** Get status history for a listing */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get(':id/history')
  async getHistory(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: { id: string }) {
    await this.propertiesService.getOwnedListing(id, user.id);
    return this.propertiesService.getStatusHistory(id);
  }
}
