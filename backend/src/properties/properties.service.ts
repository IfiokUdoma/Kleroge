import {
  BadRequestException, ForbiddenException,
  Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Property } from './entities/property.entity';
import { PropertyStatusHistory } from './entities/property-status-history.entity';
import { ListingStatus } from './entities/property-enums';
import { CreatePropertyDto } from './dto/create-property.dto';
import { fileType, FileStorageService } from '../kyc/file-storage.service';
import { KycStatus, UserRole } from '../users/entities/user-enums';
import { UsersService } from '../users/users.service';
import { isSupportedCountry } from '../common/constants/countries';

export interface PropertyFilters {
  q?: string;
  page?: number;
  country?: string;
  city?: string;
  propertyType?: string;
  minPrice?: number;
  maxPrice?: number;
  currency?: string;
}

@Injectable()
export class PropertiesService {
  private readonly logger = new Logger(PropertiesService.name);

  constructor(
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
    @InjectRepository(PropertyStatusHistory)
    private readonly historyRepo: Repository<PropertyStatusHistory>,
    private readonly fileStorage: FileStorageService,
    private readonly usersService: UsersService,
  ) {}

  async createListing(sellerId: string, dto: CreatePropertyDto): Promise<Property> {
    if (!isSupportedCountry(dto.country)) throw new BadRequestException('Unsupported listing market.');
    const seller = await this.usersService.findByIdOrNull(sellerId);
    if (!seller) throw new NotFoundException('User not found.');

    if (seller.role !== UserRole.SELLER) {
      throw new ForbiddenException('Only sellers can create property listings.');
    }
    if (seller.kycStatus !== KycStatus.APPROVED) {
      throw new ForbiddenException(
        'Your identity must be verified before you can list a property. Complete KYC first.',
      );
    }

    const property = this.propertyRepo.create({
      sellerId,
      ...dto,
      status: ListingStatus.DRAFT,
      imagePaths: [],
      documentPaths: [],
    });

    const saved = await this.propertyRepo.manager.transaction(async manager => {
      const listing = await manager.save(property);
      await manager.insert(PropertyStatusHistory, { propertyId: listing.id, fromStatus: ListingStatus.DRAFT,
        toStatus: ListingStatus.DRAFT, actorId: sellerId, note: 'Listing created as draft.' });
      return listing;
    });
    this.logger.log(`Seller ${sellerId} created property ${saved.id}`);
    return saved;
  }

  async uploadPropertyImage(
    id: string, sellerId: string, buffer: Buffer, originalName: string, _mimeType: string,
  ): Promise<Property> {
    return this.appendFile(id, sellerId, 'image', buffer, originalName);
  }

  async uploadPropertyDocument(id: string, sellerId: string, buffer: Buffer, originalName: string): Promise<Property> {
    return this.appendFile(id, sellerId, 'document', buffer, originalName);
  }

  private async appendFile(
    id: string, sellerId: string, kind: 'image' | 'document', buffer: Buffer, originalName: string,
  ): Promise<Property> {
    this.ensureEditable(await this.findOwnedOrThrow(id, sellerId));
    const stored = await this.fileStorage.saveKycFile(`property-${id}`, kind, buffer, originalName);
    try {
      return await this.propertyRepo.manager.transaction(async manager => {
        const property = await this.lockListing(manager, id);
        this.ensureOwner(property, sellerId);
        this.ensureEditable(property);
        const paths = kind === 'image' ? property.imagePaths : property.documentPaths;
        if (paths.length >= 10) throw new BadRequestException(`Maximum 10 ${kind}s per listing.`);
        paths.push(stored.storagePath);
        const updated = await manager.save(property);
        return { ...updated, documentPaths: updated.documentPaths.map((_, index) => String(index)) };
      });
    } catch (error) {
      await this.fileStorage.deleteKycFile(stored.storagePath).catch(() => undefined);
      throw error;
    }
  }

  async submitForApproval(id: string, sellerId: string): Promise<Property> {
    return this.changeStatus(id, sellerId, ListingStatus.PENDING, 'Submitted for admin approval.', property => {
      this.ensureOwner(property, sellerId);
      this.ensureEditable(property);
      if (!property.imagePaths.length || !property.documentPaths.length) {
        throw new BadRequestException('Upload at least one photo and one ownership document before submitting.');
      }
      property.rejectionReason = null;
    });
  }

  async withdrawForEditing(id: string, sellerId: string): Promise<Property> {
    return this.changeStatus(id, sellerId, ListingStatus.DRAFT, 'Seller withdrew for corrections.', async (property, manager) => {
      this.ensureOwner(property, sellerId);
      if (![ListingStatus.PENDING, ListingStatus.APPROVED].includes(property.status)) {
        throw new BadRequestException('Only pending or published listings can be withdrawn for editing.');
      }
      await this.ensureNoDeal(manager, id);
      property.publishedAt = null;
      property.reviewedAt = null;
      property.reviewedByAdminId = null;
    });
  }

  async delistProperty(id: string, sellerId: string): Promise<Property> {
    return this.changeStatus(id, sellerId, ListingStatus.DELISTED, 'Seller delisted.', async (property, manager) => {
      this.ensureOwner(property, sellerId);
      if ([ListingStatus.SOLD, ListingStatus.DELISTED].includes(property.status)) {
        throw new BadRequestException('This listing is already closed.');
      }
      await this.ensureNoDeal(manager, id);
    });
  }

  async approveProperty(id: string, adminId: string): Promise<Property> {
    return this.changeStatus(id, adminId, ListingStatus.APPROVED, 'Approved by admin.', property => {
      this.ensurePending(property);
      if (!property.documentPaths.length) throw new BadRequestException('A title or ownership document is required.');
      property.reviewedByAdminId = adminId;
      property.reviewedAt = new Date();
      property.publishedAt = new Date();
      property.rejectionReason = null;
    });
  }

  async rejectProperty(id: string, adminId: string, reason: string): Promise<Property> {
    if (!reason?.trim()) throw new BadRequestException('Rejection reason is required.');
    return this.changeStatus(id, adminId, ListingStatus.REJECTED, reason, property => {
      this.ensurePending(property);
      property.rejectionReason = reason;
      property.reviewedByAdminId = adminId;
      property.reviewedAt = new Date();
    });
  }

  private ensureOwner(property: Property, sellerId: string): void {
    if (property.sellerId !== sellerId) throw new ForbiddenException('You do not own this listing.');
  }

  private ensurePending(property: Property): void {
    if (property.status !== ListingStatus.PENDING) throw new BadRequestException('The listing is no longer under review.');
  }

  private async lockListing(manager: EntityManager, id: string): Promise<Property> {
    const property = await manager.getRepository(Property).createQueryBuilder('p')
      .addSelect('p.documentPaths').where('p.id = :id', { id }).setLock('pessimistic_write').getOne();
    if (!property) throw new NotFoundException('Property not found.');
    return property;
  }

  private async ensureNoDeal(manager: EntityManager, propertyId: string): Promise<void> {
    const [deal] = await manager.query('SELECT id FROM sandbox_deals WHERE property_id = $1 LIMIT 1', [propertyId]);
    if (deal) throw new BadRequestException('This listing is attached to a transaction and cannot be withdrawn.');
  }

  private async changeStatus(id: string, actorId: string, toStatus: ListingStatus, note: string,
    prepare: (property: Property, manager: EntityManager) => void | Promise<void>): Promise<Property> {
    return this.propertyRepo.manager.transaction(async manager => {
      const property = await this.lockListing(manager, id);
      const fromStatus = property.status;
      await prepare(property, manager);
      property.status = toStatus;
      const updated = await manager.save(property);
      await manager.insert(PropertyStatusHistory, { propertyId: id, fromStatus, toStatus, actorId, note });
      return { ...updated, documentPaths: updated.documentPaths.map((_, index) => String(index)) };
    });
  }

  /** Public: browse approved listings */
  async getApprovedListings(filters: PropertyFilters): Promise<Property[]> {
    const qb = this.propertyRepo.createQueryBuilder('p')
      .where('p.status = :status', { status: ListingStatus.APPROVED });

    if (filters.q?.trim()) {
      qb.andWhere("(p.title ILIKE :query OR p.city ILIKE :query)", { query: `%${filters.q.trim().slice(0, 100)}%` });
    }
    if (filters.currency) qb.andWhere('p.currency = :currency', { currency: filters.currency });
    if (filters.country)      qb.andWhere('p.country = :country',           { country: filters.country });
    if (filters.city)         qb.andWhere('LOWER(p.city) LIKE :city',       { city: `%${filters.city.toLowerCase()}%` });
    if (filters.propertyType) qb.andWhere('p.propertyType = :type',         { type: filters.propertyType });
    if (filters.minPrice)     qb.andWhere('p.price >= :min',                { min: filters.minPrice });
    if (filters.maxPrice)     qb.andWhere('p.price <= :max',                { max: filters.maxPrice });

    return (await qb.orderBy('p.publishedAt', 'DESC').addOrderBy('p.id', 'DESC').offset(((filters.page ?? 1) - 1) * 24).limit(24).getMany()).map(property => this.publicListing(property));
  }

  private publicListing(property: Property): Property {
    // Keep array positions for the public gallery, with storage keys confined to the server.
    return { ...property, imagePaths: property.imagePaths.map((_, index) => String(index)) };
  }

  async getPublicListing(id: string): Promise<Property> {
    const property = await this.getByIdOrThrow(id);
    if (property.status !== ListingStatus.APPROVED) throw new NotFoundException('Property not found.');
    return this.publicListing(property);
  }

  async getOwnedListing(id: string, sellerId: string): Promise<Property> {
    const property = await this.findOwnedOrThrow(id, sellerId);
    const documents = await this.propertyRepo.findOne({ where: { id }, select: { id: true, documentPaths: true } });
    property.documentPaths = (documents?.documentPaths ?? []).map((_, index) => String(index));
    return property;
  }

  async serveDocument(id: string, index: number): Promise<{ buffer: Buffer; mimeType: string }> {
    const property = await this.propertyRepo.findOne({ where: { id }, select: { id: true, documentPaths: true } });
    const key = Number.isInteger(index) && index >= 0 ? property?.documentPaths[index] : undefined;
    if (!key) throw new NotFoundException('Property document not found.');
    return { buffer: await this.fileStorage.readKycFile(key), mimeType: fileType(key) };
  }

  async editListing(id: string, sellerId: string, dto: CreatePropertyDto): Promise<Property> {
    if (!isSupportedCountry(dto.country)) throw new BadRequestException('Unsupported listing market.');
    const property = await this.findOwnedOrThrow(id, sellerId);
    this.ensureEditable(property);
    const result = await this.propertyRepo.update({ id, sellerId, status: property.status }, {
      ...dto, address: dto.address ?? null, areaSqm: dto.areaSqm ?? null,
      bedrooms: dto.bedrooms ?? null, bathrooms: dto.bathrooms ?? null,
    });
    if (!result.affected) throw new ForbiddenException('Listing status changed. Reload and try again.');
    return this.findOwnedOrThrow(id, sellerId);
  }

  private ensureEditable(property: Property): void {
    if (![ListingStatus.DRAFT, ListingStatus.REJECTED].includes(property.status)) {
      throw new ForbiddenException('Only draft or rejected listings can be edited.');
    }
  }

  async listSaved(buyerId: string): Promise<Property[]> {
    const listings = await this.propertyRepo.createQueryBuilder('p')
      .innerJoin('saved_properties', 'saved', 'saved.property_id = p.id AND saved.buyer_id = :buyerId', { buyerId })
      .where('p.status = :status', { status: ListingStatus.APPROVED })
      .orderBy('saved.saved_at', 'DESC').limit(100).getMany();
    return listings.map(property => this.publicListing(property));
  }

  async saveForBuyer(buyerId: string, propertyId: string): Promise<void> {
    await this.getPublicListing(propertyId);
    await this.propertyRepo.query(`
      INSERT INTO saved_properties (buyer_id, property_id) VALUES ($1, $2) ON CONFLICT DO NOTHING
    `, [buyerId, propertyId]);
  }

  async removeSaved(buyerId: string, propertyId: string): Promise<void> {
    await this.propertyRepo.query('DELETE FROM saved_properties WHERE buyer_id = $1 AND property_id = $2', [buyerId, propertyId]);
  }

  async getById(id: string): Promise<Property | null> {
    return this.propertyRepo.findOne({ where: { id } });
  }

  async getByIdOrThrow(id: string): Promise<Property> {
    const p = await this.getById(id);
    if (!p) throw new NotFoundException('Property not found.');
    return p;
  }

  async getSellerListings(sellerId: string): Promise<Property[]> {
    return this.propertyRepo.find({
      where: { sellerId },
      order: { createdAt: 'DESC' },
    });
  }

  async getStatusHistory(propertyId: string): Promise<PropertyStatusHistory[]> {
    return this.historyRepo.find({
      where: { propertyId },
      order: { createdAt: 'ASC' },
    });
  }

  async getPendingListings(): Promise<Property[]> {
    const properties = await this.propertyRepo.createQueryBuilder('p')
      .addSelect('p.documentPaths').where('p.status = :status', { status: ListingStatus.PENDING })
      .orderBy('p.updatedAt', 'ASC').take(100).getMany();
    return properties.map(property => ({
      ...property,
      documentPaths: property.documentPaths.map((_, index) => String(index)),
    }));
  }

  async serveImage(propertyId: string, index: number, viewer?: { id: string; role: string }): Promise<{ buffer: Buffer; mimeType: string }> {
    const property = await this.getByIdOrThrow(propertyId);
    if (property.status !== ListingStatus.APPROVED && (!viewer || (viewer.id !== property.sellerId && viewer.role !== UserRole.ADMIN))) {
      throw new NotFoundException('Image not found.');
    }
    if (!Number.isInteger(index) || index < 0 || index >= property.imagePaths.length) {
      throw new NotFoundException('Image not found.');
    }
    const buffer = await this.fileStorage.readKycFile(property.imagePaths[index]);
    const ext = property.imagePaths[index].split('.').pop()?.toLowerCase() ?? 'jpg';
    const mimeMap: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
    return { buffer, mimeType: mimeMap[ext] ?? 'image/jpeg' };
  }

  private async findOwnedOrThrow(propertyId: string, sellerId: string): Promise<Property> {
    const property = await this.getByIdOrThrow(propertyId);
    if (property.sellerId !== sellerId) {
      throw new ForbiddenException('You do not own this listing.');
    }
    return property;
  }

}
