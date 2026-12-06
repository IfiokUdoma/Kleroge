import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSandboxDeals1735900000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE sandbox_deals (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL REFERENCES properties(id),
        buyer_id uuid NOT NULL REFERENCES users(id),
        seller_id uuid NOT NULL REFERENCES users(id),
        title varchar(200) NOT NULL,
        amount numeric(18,2) NOT NULL CHECK (amount > 0),
        currency varchar(3) NOT NULL,
        stage text NOT NULL DEFAULT 'opened' CHECK (stage IN ('opened', 'documents_verified', 'transfer_complete')),
        escrow text NOT NULL DEFAULT 'awaiting_funding' CHECK (escrow IN ('awaiting_funding', 'held', 'released')),
        frozen boolean NOT NULL DEFAULT false,
        agreement_key text,
        agreement_digest text,
        buyer_signed_at timestamptz,
        seller_signed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (buyer_id, property_id),
        CHECK (buyer_id <> seller_id),
        CHECK ((escrow = 'released') = (stage = 'transfer_complete'))
      );
      CREATE INDEX sandbox_deals_seller_idx ON sandbox_deals(seller_id, created_at DESC);
      CREATE TABLE sandbox_deal_events (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        deal_id uuid NOT NULL REFERENCES sandbox_deals(id) ON DELETE CASCADE,
        actor_id uuid NOT NULL REFERENCES users(id),
        action text NOT NULL,
        note text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX sandbox_deal_events_deal_idx ON sandbox_deal_events(deal_id, id);
      CREATE INDEX property_discovery_idx ON properties ("publishedAt" DESC, id DESC) WHERE status = 'approved';
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('DROP INDEX property_discovery_idx; DROP TABLE sandbox_deal_events; DROP TABLE sandbox_deals');
  }
}
