import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
export enum KycReviewAction { SUBMITTED = 'submitted', APPROVED = 'approved', REJECTED = 'rejected', RESUBMITTED = 'resubmitted' }
@Entity('kyc_review_log')
export class KycReviewLog {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column({ type: 'uuid' }) userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'enum', enum: KycReviewAction }) action: KycReviewAction;
  @Column({ type: 'uuid', nullable: true }) adminId: string | null;
  @Column({ type: 'varchar', nullable: true }) note: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
