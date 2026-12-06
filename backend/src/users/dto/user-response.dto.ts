import { User } from '../entities/user.entity';
export class UserResponseDto {
  id: string; fullName: string; email: string; emailVerified: boolean;
  phone: string | null; phoneVerified: boolean; country: string;
  preferredCurrency: string; role: string; kycStatus: string;
  accountStatus: string; createdAt: Date;
  static fromEntity(u: User): UserResponseDto {
    const d = new UserResponseDto();
    d.id = u.id; d.fullName = u.fullName; d.email = u.email;
    d.emailVerified = u.emailVerified; d.phone = u.phone;
    d.phoneVerified = u.phoneVerified; d.country = u.country;
    d.preferredCurrency = u.preferredCurrency; d.role = u.role;
    d.kycStatus = u.kycStatus; d.accountStatus = u.accountStatus;
    d.createdAt = u.createdAt;
    return d;
  }
}
