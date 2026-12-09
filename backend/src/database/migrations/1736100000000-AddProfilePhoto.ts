import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProfilePhoto1736100000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query('ALTER TABLE users ADD COLUMN "profilePhotoKey" varchar');
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('ALTER TABLE users DROP COLUMN "profilePhotoKey"');
  }
}
