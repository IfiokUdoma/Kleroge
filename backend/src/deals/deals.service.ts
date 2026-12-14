import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { DataSource, EntityManager } from 'typeorm';
import { FileStorageService } from '../kyc/file-storage.service';
import { UserRole } from '../users/entities/user-enums';

export type Viewer = { id: string; role: UserRole };
export type DealAction = 'fund' | 'sign' | 'verify' | 'request_release' | 'release' | 'freeze' | 'unfreeze' | 'note';

const fields = `id, property_id, buyer_id, seller_id, title, amount, currency, stage, escrow,
  frozen, agreement_digest, buyer_signed_at, seller_signed_at, created_at`;

@Injectable()
export class DealsService {
  constructor(private readonly db: DataSource, private readonly storage: FileStorageService) {}

  enabled(): boolean {
    return process.env.ENABLE_DEAL_SANDBOX === 'true';
  }

  private requireEnabled(): void {
    if (!this.enabled()) throw new NotFoundException('The transaction sandbox is disabled.');
  }

  async begin(propertyId: string, buyer: Viewer) {
    this.requireEnabled();
    if (buyer.role !== UserRole.BUYER) throw new ForbiddenException('A buyer account is required.');
    return this.db.transaction(async manager => {
      const [property] = await manager.query(`
        SELECT p.id, p.title, p.price, p.currency, p."sellerId"
        FROM properties p JOIN users seller ON seller.id = p."sellerId"
        JOIN users buyer ON buyer.id = $2
        WHERE p.id = $1 AND p.status = 'approved' AND p."sellerId" <> buyer.id
          AND buyer."kycStatus" = 'approved' AND seller."kycStatus" = 'approved'
        FOR SHARE OF p`, [propertyId, buyer.id]);
      if (!property) throw new ForbiddenException('An approved listing and verified buyer and seller are required.');
      const [created] = await manager.query(`
        INSERT INTO sandbox_deals (property_id, buyer_id, seller_id, title, amount, currency)
        VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (buyer_id, property_id) DO NOTHING RETURNING ${fields}
      `, [property.id, buyer.id, property.sellerId, property.title, property.price, property.currency]);
      if (created) {
        await this.event(manager, created.id, buyer.id, 'opened');
        return created;
      }
      const [existing] = await manager.query(`SELECT ${fields} FROM sandbox_deals WHERE property_id = $1 AND buyer_id = $2`, [propertyId, buyer.id]);
      return existing;
    });
  }

  async list(viewer: Viewer) {
    this.requireEnabled();
    const where = viewer.role === UserRole.ADMIN ? '' : 'WHERE buyer_id = $1 OR seller_id = $1';
    return this.db.query(`SELECT ${fields} FROM sandbox_deals ${where} ORDER BY created_at DESC LIMIT 100`,
      viewer.role === UserRole.ADMIN ? [] : [viewer.id]);
  }

  async details(id: string, viewer: Viewer) {
    this.requireEnabled();
    await this.find(this.db.manager, id, viewer);
    const [deal] = await this.db.query(`SELECT ${fields}, EXISTS (SELECT 1 FROM sandbox_deal_events WHERE deal_id = $1 AND action = 'request_release') AS release_requested FROM sandbox_deals WHERE id = $1`, [id]);
    const events = await this.db.query(`SELECT id, action, ${viewer.role === UserRole.ADMIN ? 'note' : 'NULL AS note'}, created_at
      FROM sandbox_deal_events WHERE deal_id = $1 ORDER BY id DESC LIMIT 200`, [id]);
    return { ...deal, events };
  }

  async uploadAgreement(id: string, viewer: Viewer, buffer: Buffer) {
    this.requireEnabled();
    try {
      const pdf = await PDFDocument.load(buffer, { updateMetadata: false });
      if (!pdf.getPageCount() || pdf.getPageCount() > 100) throw new Error('Unsupported page count.');
    } catch {
      throw new BadRequestException('Upload a valid, unencrypted PDF agreement with 1 to 100 pages.');
    }
    const existing = await this.find(this.db.manager, id, viewer);
    if (existing.seller_id !== viewer.id) throw new ForbiddenException('Only the seller can upload the agreement.');
    let newKey: string | undefined;
    try {
      const previousKey = await this.db.transaction(async manager => {
        const deal = await this.find(manager, id, viewer, true);
        if (deal.frozen || deal.escrow !== 'held' || deal.buyer_signed_at || deal.seller_signed_at) {
          throw new ConflictException('Documents can be added while funds are held and before either party signs.');
        }
        let packet = buffer;
        if (deal.agreement_key) {
          const original = await this.storage.readKycFile(deal.agreement_key);
          if (original.length + buffer.length > 10 * 1024 * 1024) {
            throw new BadRequestException('The document packet cannot exceed 10 MB.');
          }
          const combined = await PDFDocument.load(original, { updateMetadata: false });
          const addition = await PDFDocument.load(buffer, { updateMetadata: false });
          if (combined.getPageCount() + addition.getPageCount() > 100) {
            throw new BadRequestException('The document packet cannot exceed 100 pages.');
          }
          for (const page of await combined.copyPages(addition, addition.getPageIndices())) {
            combined.addPage(page);
          }
          packet = Buffer.from(await combined.save());
          if (packet.length > 10 * 1024 * 1024) {
            throw new BadRequestException('The document packet cannot exceed 10 MB.');
          }
        }
        const saved = await this.storage.saveKycFile(`deal-${id}`, 'agreement', packet, 'agreement.pdf');
        newKey = saved.storagePath;
        const digest = createHash('sha256').update(packet).digest('hex');
        await manager.query('UPDATE sandbox_deals SET agreement_key = $2, agreement_digest = $3 WHERE id = $1', [id, newKey, digest]);
        await this.event(manager, id, viewer.id, 'agreement_uploaded');
        return deal.agreement_key as string | null;
      });
      if (previousKey) await this.storage.deleteKycFile(previousKey).catch(() => undefined);
    } catch (error) {
      if (newKey) await this.storage.deleteKycFile(newKey).catch(() => undefined);
      throw error;
    }
    return this.details(id, viewer);
  }

  async agreement(id: string, viewer: Viewer) {
    this.requireEnabled();
    const deal = await this.find(this.db.manager, id, viewer);
    if (!deal.agreement_key) throw new NotFoundException('Agreement is unavailable.');
    return this.storage.readKycFile(deal.agreement_key);
  }

  async signedCopy(id: string, viewer: Viewer): Promise<Buffer> {
    this.requireEnabled();
    const deal = await this.find(this.db.manager, id, viewer);
    if (!deal.agreement_key || !deal.buyer_signed_at || !deal.seller_signed_at) {
      throw new ConflictException('Both parties must record their test signatures.');
    }
    const original = await this.storage.readKycFile(deal.agreement_key);
    if (createHash('sha256').update(original).digest('hex') !== deal.agreement_digest) {
      throw new ConflictException('The agreement could not be verified against its signature record.');
    }
    const pdf = await PDFDocument.load(original, { updateMetadata: false });
    const page = pdf.addPage([595, 842]);
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const mono = await pdf.embedFont(StandardFonts.Courier);
    page.drawText('Kleroge sandbox signature record', { x: 48, y: 770, size: 22, font: regular, color: rgb(0.05, 0.24, 0.17) });
    const lines = [
      'Fictional transaction. Sandbox acknowledgements only.',
      `Deal: ${id}`,
      `Buyer: ${new Date(deal.buyer_signed_at).toISOString()}`,
      `Seller: ${new Date(deal.seller_signed_at).toISOString()}`,
      'SHA-256 of the original PDF:',
      deal.agreement_digest,
    ];
    lines.forEach((line, index) => page.drawText(line, { x: 48, y: 730 - index * 24, size: 11, font: mono }));
    return Buffer.from(await pdf.save());
  }

  async act(id: string, viewer: Viewer, action: DealAction, note?: string, digest?: string) {
    this.requireEnabled();
    await this.db.transaction(async manager => {
      const deal = await this.find(manager, id, viewer, true);
      const admin = viewer.role === UserRole.ADMIN;
      const buyer = viewer.id === deal.buyer_id;
      const seller = viewer.id === deal.seller_id;
      if ((action === 'fund' && !buyer) || (action === 'sign' && !buyer && !seller)
        || (!['fund', 'sign'].includes(action) && !admin)) throw new ForbiddenException('Action unavailable for this account.');
      if (deal.frozen && ['fund', 'sign', 'verify', 'request_release', 'release'].includes(action)) {
        throw new ConflictException('This deal is frozen.');
      }

      switch (action) {
        case 'fund':
          if (deal.escrow === 'held') return;
          if (deal.escrow !== 'awaiting_funding') throw new ConflictException('This deal cannot be funded.');
          await this.checkSandboxReservation(manager, deal.property_id, id, ['held', 'released']);
          await manager.query("UPDATE sandbox_deals SET escrow = 'held' WHERE id = $1", [id]);
          break;
        case 'sign': {
          if (!digest || deal.agreement_digest !== digest || deal.escrow !== 'held') {
            throw new ConflictException('Review the current agreement before recording your signature.');
          }
          const column = buyer ? 'buyer_signed_at' : 'seller_signed_at';
          if (deal[column]) return;
          await manager.query(`UPDATE sandbox_deals SET ${column} = now() WHERE id = $1`, [id]);
          break;
        }
        case 'verify':
          if (deal.stage === 'documents_verified') return;
          if (deal.escrow !== 'held' || !deal.buyer_signed_at || !deal.seller_signed_at) {
            throw new ConflictException('Both signatures and simulated funds are required.');
          }
          await manager.query("UPDATE sandbox_deals SET stage = 'documents_verified' WHERE id = $1", [id]);
          break;
        case 'request_release':
        case 'release': {
          if (deal.escrow === 'released') return;
          if (deal.escrow !== 'held' || deal.stage !== 'documents_verified') {
            throw new ConflictException('The agreement must be verified before simulated release.');
          }
          const [request] = await manager.query(
            "SELECT 1 FROM sandbox_deal_events WHERE deal_id = $1 AND action = 'request_release' LIMIT 1", [id],
          );
          if (action === 'request_release') {
            if (request) return;
            break;
          }
          if (!request) throw new ConflictException('Request release before confirming the simulated payout.');
          await this.checkSandboxReservation(manager, deal.property_id, id, ['released']);
          await manager.query("UPDATE sandbox_deals SET escrow = 'released', stage = 'transfer_complete' WHERE id = $1", [id]);
          break;
        }
        case 'freeze':
        case 'unfreeze': {
          if (!note?.trim()) throw new BadRequestException('A dispute reason is required.');
          if (deal.escrow === 'released') throw new ConflictException('This deal is complete.');
          const freeze = action === 'freeze';
          if (deal.frozen === freeze) return;
          await manager.query('UPDATE sandbox_deals SET frozen = $2 WHERE id = $1', [id, freeze]);
          break;
        }
        case 'note':
          if (!note?.trim()) throw new BadRequestException('Enter a dispute note.');
          break;
      }
      await this.event(manager, id, viewer.id, action, note?.trim());
    });
    return this.details(id, viewer);
  }

  private async checkSandboxReservation(manager: EntityManager, propertyId: string, dealId: string, occupiedStates: string[]) {
    // Serialize competing deals on the same property, including deals funded before this check existed.
    await manager.query('SELECT id FROM properties WHERE id = $1 FOR UPDATE', [propertyId]);
    const [competing] = await manager.query(
      'SELECT escrow FROM sandbox_deals WHERE property_id = $1 AND id <> $2 AND escrow = ANY($3::text[]) LIMIT 1',
      [propertyId, dealId, occupiedStates],
    );
    if (competing) throw new ConflictException('Another sandbox deal already reserved or purchased this listing.');
  }

  private async find(manager: EntityManager, id: string, viewer: Viewer, lock = false) {
    const [deal] = await manager.query(`SELECT * FROM sandbox_deals WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`, [id]);
    if (!deal || (viewer.role !== UserRole.ADMIN && ![deal.buyer_id, deal.seller_id].includes(viewer.id))) {
      throw new NotFoundException('Deal not found.');
    }
    return deal;
  }

  private async event(manager: EntityManager, id: string, actor: string, action: string, note?: string) {
    await manager.query('INSERT INTO sandbox_deal_events (deal_id, actor_id, action, note) VALUES ($1, $2, $3, $4)',
      [id, actor, action, note ?? null]);
  }
}
