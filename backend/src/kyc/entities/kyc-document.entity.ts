import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { KycDocumentStatus, KycDocumentType } from './kyc-enums';
@Entity('kyc_documents')
export class KycDocument {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column({ type: 'uuid' }) userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'enum', enum: KycDocumentType }) documentType: KycDocumentType;
  @Column({ type: 'enum', enum: KycDocumentStatus, default: KycDocumentStatus.UPLOADED }) status: KycDocumentStatus;
  @Column({ type: 'varchar' }) originalName: string;
  @Column({ type: 'varchar' }) mimeType: string;
  @Column({ type: 'int' }) sizeBytes: number;
  @Column({ type: 'varchar', select: false }) storagePath: string;
  @Column({ type: 'varchar', nullable: true }) rejectionReason: string | null;
  @Column({ type: 'uuid', nullable: true }) reviewedByAdminId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) reviewedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
