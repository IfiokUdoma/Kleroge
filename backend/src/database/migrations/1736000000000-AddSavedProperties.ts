import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSavedProperties1736000000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE saved_properties (
        buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
        saved_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (buyer_id, property_id)
      );
      CREATE INDEX saved_properties_buyer_time_idx ON saved_properties (buyer_id, saved_at DESC);
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('DROP TABLE saved_properties');
  }
}
