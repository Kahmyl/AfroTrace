import { MigrationInterface, QueryRunner } from "typeorm";

export class AddWalletNonces20260517002000 implements MigrationInterface {
  name = "AddWalletNonces20260517002000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE wallet_nonces (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL,
        wallet_address varchar(128) NOT NULL,
        nonce varchar(128) NOT NULL,
        message text NOT NULL,
        expires_at timestamptz NOT NULL,
        used_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_wallet_nonces_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT uq_wallet_nonces_nonce UNIQUE (nonce)
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_wallet_nonces_user_id ON wallet_nonces(user_id)`);
    await queryRunner.query(`CREATE INDEX idx_wallet_nonces_wallet_address ON wallet_nonces(wallet_address)`);
    await queryRunner.query(`CREATE INDEX idx_wallet_nonces_expires_at ON wallet_nonces(expires_at)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS wallet_nonces`);
  }
}
