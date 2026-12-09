import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { AccountStatus, KycStatus, UserRole } from './user-enums';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index({ unique: true }) @Column({ type: 'varchar', length: 255, unique: true }) email: string;
  @Column({ type: 'varchar', length: 120 }) fullName: string;
  @Column({ default: false }) emailVerified: boolean;
  @Column({ type: 'varchar', length: 32, nullable: true }) phone: string | null;
  @Column({ type: 'varchar', nullable: true, select: false }) profilePhotoKey: string | null;
  @Column({ default: false }) phoneVerified: boolean;
  @Column({ type: 'varchar', select: false }) passwordHash: string;
  @Column({ type: 'varchar', length: 2 }) country: string;
  @Column({ type: 'varchar', length: 3, default: 'USD' }) preferredCurrency: string;
  @Column({ type: 'enum', enum: UserRole, default: UserRole.BUYER }) role: UserRole;
  @Column({ type: 'enum', enum: KycStatus, default: KycStatus.NOT_STARTED }) kycStatus: KycStatus;
  @Column({ type: 'enum', enum: AccountStatus, default: AccountStatus.ACTIVE }) accountStatus: AccountStatus;
  @Column({ type: 'int', default: 0 }) tokenVersion: number;
  @Column({ type: 'timestamptz', nullable: true }) lastLoginAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
