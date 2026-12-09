import { FileStorageService, fileType } from '../kyc/file-storage.service';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { KycStatus } from './entities/user-enums';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly storage: FileStorageService,
  ) {}

  async getProfilePhoto(id: string) {
    const user = await this.repo.findOne({ where: { id }, select: { id: true, profilePhotoKey: true } });
    if (!user?.profilePhotoKey) throw new NotFoundException('No profile photo.');
    return { body: await this.storage.readKycFile(user.profilePhotoKey), type: fileType(user.profilePhotoKey) };
  }

  async saveProfilePhoto(id: string, file: Express.Multer.File): Promise<void> {
    const stored = await this.storage.saveKycFile(id, 'image', file.buffer, file.originalname);
    let previous: string | null;
    try {
      previous = await this.repo.manager.transaction(async manager => {
        const user = await manager.findOne(User, {
          where: { id }, select: { id: true, profilePhotoKey: true }, lock: { mode: 'pessimistic_write' },
        });
        if (!user) throw new NotFoundException('Account not found.');
        await manager.update(User, id, { profilePhotoKey: stored.storagePath });
        return user.profilePhotoKey;
      });
    } catch (error) {
      await this.storage.deleteKycFile(stored.storagePath).catch(() => this.logger.warn('Could not clean up failed profile upload.'));
      throw error;
    }
    if (previous) await this.storage.deleteKycFile(previous).catch(() => this.logger.warn('Could not clean up replaced profile photo.'));
  }

  async create(input: CreateUserInput): Promise<User> {
    return this.repo.save(this.repo.create(input));
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.repo.createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.toLowerCase() })
      .getOne();
  }

  async findByEmailOrNull(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email: email.toLowerCase() } });
  }

  async findByIdOrNull(id: string): Promise<User | null> {
    return this.repo.findOne({ where: { id } });
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<User> {
    await this.repo.manager.transaction(async manager => {
      const user = await manager.findOne(User, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!user) throw new NotFoundException('Account not found.');
      if (!Object.keys(dto).length) return;
      await manager.update(User, id, {
        ...dto, ...(dto.phone !== undefined && dto.phone !== user.phone ? { phoneVerified: false } : {}),
      });
    });
    return (await this.findByIdOrNull(id))!;
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.repo.update(id, { lastLoginAt: new Date() });
  }

  async updateKycStatus(id: string, kycStatus: KycStatus): Promise<void> {
    await this.repo.update(id, { kycStatus });
  }

  async bumpTokenVersion(id: string): Promise<void> {
    await this.repo.increment({ id }, 'tokenVersion', 1);
  }

  async setPasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.repo.update(id, { passwordHash });
  }
}
