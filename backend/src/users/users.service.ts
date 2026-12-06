import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { KycStatus } from './entities/user-enums';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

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
    await this.repo.update(id, dto);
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
