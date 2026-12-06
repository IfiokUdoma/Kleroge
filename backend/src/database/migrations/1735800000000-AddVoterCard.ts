import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVoterCard1735800000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TYPE kyc_document_type_enum ADD VALUE IF NOT EXISTS 'voter_card'");
  }

  async down(): Promise<void> {
    throw new Error('Voter card records must be preserved. Restore via a forward migration.');
  }
}
