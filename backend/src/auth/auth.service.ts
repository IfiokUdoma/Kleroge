import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto, AuthResponseDto, AuthTokensDto } from './dto/auth.dto';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { RefreshToken } from './entities/refresh-token.entity';
import { hashToken, parseDurationToMs, RequestMeta } from './utils/auth.util';
import { isSupportedCountry } from '../common/constants/countries';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken) private readonly rtRepo: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResponseDto> {
    const email = dto.email.toLowerCase().trim();
    if (!isSupportedCountry(dto.country)) throw new BadRequestException(`Kleroge is not yet available in "${dto.country}".`);
    if (await this.usersService.findByEmailOrNull(email)) throw new ConflictException('Unable to create account with the provided details.');
    if (Buffer.byteLength(dto.password, 'utf8') > 72) throw new BadRequestException('Password exceeds the supported byte limit.');
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.usersService.create({ fullName: dto.fullName.trim(), email, passwordHash, phone: dto.phone, country: dto.country.toUpperCase(), role: dto.role });
    return { user: UserResponseDto.fromEntity(user), tokens: await this.issueTokenPair(user.id, user.email, user.role, user.tokenVersion, meta) };
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResponseDto> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.usersService.findByEmailWithPassword(email);
    const invalid = new UnauthorizedException('Invalid email or password.');
    if (!user) throw invalid;
    if (!await bcrypt.compare(dto.password, user.passwordHash)) throw invalid;
    if (user.accountStatus !== 'active') throw new UnauthorizedException('Account not active.');
    await this.usersService.updateLastLogin(user.id);
    return { user: UserResponseDto.fromEntity(user), tokens: await this.issueTokenPair(user.id, user.email, user.role, user.tokenVersion, meta) };
  }

  async refresh(raw: string, meta: RequestMeta): Promise<AuthTokensDto> {
    const hash = hashToken(raw);
    const token = await this.rtRepo.findOne({ where: { tokenHash: hash } });
    if (!token) throw new UnauthorizedException('Invalid refresh token.');
    const rotated = await this.rtRepo.manager.transaction(async manager => {
      // Lock the user first, matching logout-all's lock order.
      const user = await manager.findOne(User, { where: { id: token.userId }, lock: { mode: 'pessimistic_write' } });
      if (!user || user.accountStatus !== 'active') throw new UnauthorizedException('Account not active.');
      const repo = manager.getRepository(RefreshToken);
      const stored = await repo.findOne({ where: { tokenHash: hash }, lock: { mode: 'pessimistic_write' } });
      if (!stored || stored.expiresAt.getTime() < Date.now()) throw new UnauthorizedException('Refresh token expired.');
      if (stored.revoked) {
        await manager.increment(User, { id: user.id }, 'tokenVersion', 1);
        await repo.update({ userId: user.id, revoked: false }, { revoked: true, revokedAt: new Date() });
        return null;
      }
      await repo.update(stored.id, { revoked: true, revokedAt: new Date() });
      return this.issueTokenPair(user.id, user.email, user.role, user.tokenVersion, meta, repo);
    });
    if (!rotated) throw new UnauthorizedException('Session invalidated. Please log in again.');
    return rotated;
  }

  async logout(raw: string): Promise<void> {
    await this.rtRepo.update({ tokenHash: hashToken(raw) }, { revoked: true, revokedAt: new Date() });
  }

  async logoutAllSessions(userId: string): Promise<void> {
    await this.rtRepo.manager.transaction(async manager => {
      await manager.increment(User, { id: userId }, 'tokenVersion', 1);
      await manager.update(RefreshToken, { userId, revoked: false }, { revoked: true, revokedAt: new Date() });
    });
  }

  private async issueTokenPair(userId: string, email: string, role: JwtPayload['role'], tokenVersion: number, meta: RequestMeta, repository = this.rtRepo): Promise<AuthTokensDto> {
    const payload: JwtPayload = { sub: userId, email, role, tokenVersion };
    const aExp = this.config.get<string>('jwt.accessExpiresIn')!;
    const rExp = this.config.get<string>('jwt.refreshExpiresIn')!;
    const expiresIn = Math.floor(parseDurationToMs(aExp) / 1000);
    const accessToken = await this.jwtService.signAsync(payload, { secret: this.config.get<string>('jwt.accessSecret'), expiresIn });
    const raw = `${uuidv4()}.${uuidv4()}`;
    await repository.save(repository.create({ userId, tokenHash: hashToken(raw), userAgent: meta.userAgent ?? null, ipAddress: meta.ipAddress ?? null, expiresAt: new Date(Date.now() + parseDurationToMs(rExp)) }));
    return { accessToken, refreshToken: raw, expiresIn };
  }
}
