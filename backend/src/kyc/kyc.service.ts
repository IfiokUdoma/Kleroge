import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { KycDocument } from './entities/kyc-document.entity';
import { KycReviewLog, KycReviewAction } from './entities/kyc-review-log.entity';
import { KycDocumentStatus, KycDocumentType, IDENTITY_DOCUMENT_TYPES } from './entities/kyc-enums';
import { fileType, FileStorageService } from './file-storage.service';
import { User } from '../users/entities/user.entity';
import { KycStatus } from '../users/entities/user-enums';

export interface UploadDocumentInput { userId: string; documentType: KycDocumentType; buffer: Buffer; originalName: string; mimeType: string; sizeBytes: number; }
export interface AdminReviewInput { adminId: string; action: 'approve' | 'reject'; rejectionReason?: string; }

@Injectable()
export class KycService {
  private readonly logger = new Logger(KycService.name);
  constructor(
    @InjectRepository(KycDocument) private readonly docRepo: Repository<KycDocument>,
    @InjectRepository(KycReviewLog) private readonly logRepo: Repository<KycReviewLog>,
    private readonly fileStorage: FileStorageService,
  ) {}

  async uploadDocument(input: UploadDocumentInput): Promise<KycDocument> {
    const stored = await this.fileStorage.saveKycFile(input.userId, input.documentType, input.buffer, input.originalName);
    try {
      const { document, obsoleteKeys } = await this.docRepo.manager.transaction(async manager => {
        const user = await this.lockUser(manager, input.userId);
        this.ensureEditable(user);
        const repo = manager.getRepository(KycDocument);
        const identity = IDENTITY_DOCUMENT_TYPES.some(type => type === input.documentType);
        const documentTypes = identity ? [...IDENTITY_DOCUMENT_TYPES] as KycDocumentType[] : [input.documentType];
        const existing = await repo.find({ where: { userId: input.userId, documentType: In(documentTypes) },
          select: { id: true, storagePath: true } });
        if (existing.length) await repo.delete(existing.map(doc => doc.id));
        const document = await repo.save(repo.create({ userId: input.userId, documentType: input.documentType,
          status: KycDocumentStatus.UPLOADED, originalName: input.originalName, mimeType: fileType(stored.storagePath),
          sizeBytes: input.sizeBytes, storagePath: stored.storagePath }));
        const { storagePath: _privatePath, ...safeDocument } = document;
        return { document: safeDocument as KycDocument, obsoleteKeys: existing.map(doc => doc.storagePath) };
      });
      for (const key of obsoleteKeys) {
        await this.fileStorage.deleteKycFile(key).catch(() => this.logger.warn('Unable to remove a superseded KYC file.'));
      }
      return document;
    } catch (error) {
      await this.fileStorage.deleteKycFile(stored.storagePath).catch(() => undefined);
      throw error;
    }
  }

  async submitForReview(userId: string): Promise<void> {
    await this.docRepo.manager.transaction(async manager => {
      const user = await this.lockUser(manager, userId);
      this.ensureEditable(user);
      const repo = manager.getRepository(KycDocument);
      const acceptedTypes = [...IDENTITY_DOCUMENT_TYPES, KycDocumentType.PROOF_OF_ADDRESS] as KycDocumentType[];
      const docs = await repo.findBy({ userId, documentType: In(acceptedTypes) });
      if (!docs.some(doc => IDENTITY_DOCUMENT_TYPES.some(type => type === doc.documentType))) {
        throw new BadRequestException('Upload a government-issued ID.');
      }
      if (!docs.some(doc => doc.documentType === KycDocumentType.PROOF_OF_ADDRESS)) {
        throw new BadRequestException('Upload proof of address.');
      }
      await repo.update(docs.map(doc => doc.id), { status: KycDocumentStatus.UNDER_REVIEW, rejectionReason: null,
        reviewedByAdminId: null, reviewedAt: null });
      await manager.update(User, userId, { kycStatus: KycStatus.PENDING });
      await manager.insert(KycReviewLog, { userId, action: KycReviewAction.SUBMITTED, adminId: null,
        note: `Submitted ${docs.length} doc(s).` });
    });
  }

  private async lockUser(manager: EntityManager, id: string): Promise<User> {
    const user = await manager.findOne(User, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!user) throw new NotFoundException('User not found.');
    return user;
  }

  private ensureEditable(user: User): void {
    if (user.kycStatus === KycStatus.APPROVED) throw new ForbiddenException('KYC already approved.');
    if (user.kycStatus === KycStatus.PENDING) throw new ForbiddenException('Documents under review. Wait for outcome first.');
  }

  async getDocumentsForUser(userId: string): Promise<KycDocument[]> { return this.docRepo.find({ where: { userId }, order: { createdAt: 'DESC' } }); }

  async getDocumentFile(docId: string, requestingUserId: string, isAdmin: boolean): Promise<{ buffer: Buffer; mimeType: string; originalName: string }> {
    const doc = await this.docRepo.findOne({ where: { id: docId }, select: { id: true, userId: true, storagePath: true, mimeType: true, originalName: true, documentType: true, status: true, sizeBytes: true, rejectionReason: true, reviewedByAdminId: true, reviewedAt: true, createdAt: true, updatedAt: true } });
    if (!doc) throw new NotFoundException('Document not found.');
    if (!isAdmin && doc.userId !== requestingUserId) throw new ForbiddenException('Access denied.');
    return { buffer: await this.fileStorage.readKycFile(doc.storagePath), mimeType: doc.mimeType, originalName: doc.originalName };
  }

  async getPendingSubmissions(): Promise<{ userId: string; applicant: Pick<User, 'fullName' | 'email' | 'role' | 'country' | 'phone'> | null; documents: KycDocument[]; submittedAt: Date }[]> {
    const docs = await this.docRepo.find({ where: { status: KycDocumentStatus.UNDER_REVIEW }, order: { updatedAt: 'ASC' } });
    const grouped = docs.reduce<Record<string, KycDocument[]>>((acc, d) => { if (!acc[d.userId]) acc[d.userId] = []; acc[d.userId].push(d); return acc; }, {});
    const users = Object.keys(grouped);
    if (!users.length) return [];
    const applicants = await this.docRepo.manager.find(User, {
      where: { id: In(users) },
      select: { id: true, fullName: true, email: true, role: true, country: true, phone: true },
    });
    const byId = new Map(applicants.map(({ id, ...profile }) => [id, profile]));
    return Object.entries(grouped).map(([userId, userDocs]) => ({
      userId, applicant: byId.get(userId) ?? null, documents: userDocs, submittedAt: userDocs[0].updatedAt,
    }));
  }

  async reviewSubmission(userId: string, input: AdminReviewInput): Promise<void> {
    const approved = input.action === 'approve';
    const reason = input.rejectionReason?.trim();
    if (!approved && !reason) throw new BadRequestException('Rejection reason required.');
    await this.docRepo.manager.transaction(async manager => {
      const user = await this.lockUser(manager, userId);
      if (user.kycStatus !== KycStatus.PENDING) throw new BadRequestException('This submission is no longer pending.');
      const result = await manager.update(KycDocument, { userId, status: KycDocumentStatus.UNDER_REVIEW }, {
        status: approved ? KycDocumentStatus.ACCEPTED : KycDocumentStatus.REJECTED,
        rejectionReason: approved ? null : reason, reviewedByAdminId: input.adminId, reviewedAt: new Date(),
      });
      if (!result.affected) throw new BadRequestException('This submission has no documents under review.');
      await manager.update(User, userId, { kycStatus: approved ? KycStatus.APPROVED : KycStatus.REJECTED });
      await manager.insert(KycReviewLog, { userId, adminId: input.adminId,
        action: approved ? KycReviewAction.APPROVED : KycReviewAction.REJECTED,
        note: approved ? 'Approved.' : reason });
    });
  }

  async getReviewLog(userId: string): Promise<KycReviewLog[]> { return this.logRepo.find({ where: { userId }, order: { createdAt: 'ASC' } }); }
}
