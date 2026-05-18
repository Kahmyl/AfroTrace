import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBlockchainFoundation20260517005000 implements MigrationInterface {
  name = "AddBlockchainFoundation20260517005000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE artworks ADD COLUMN mint_status text NOT NULL DEFAULT 'not_minted'`);
    await queryRunner.query(`ALTER TABLE artworks ADD COLUMN provenance_status text NOT NULL DEFAULT 'off_chain'`);
    await queryRunner.query(`ALTER TABLE artworks ADD COLUMN current_owner_wallet_address varchar(128)`);

    await queryRunner.query(`
      CREATE TABLE mint_intents (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        requested_by_user_id uuid NOT NULL,
        chain_id integer NOT NULL,
        contract_address varchar(128) NOT NULL,
        creator_wallet_address varchar(128) NOT NULL,
        owner_wallet_address varchar(128) NOT NULL,
        metadata_uri text NOT NULL,
        metadata_hash varchar(66) NOT NULL,
        royalty_bps integer NOT NULL,
        status text NOT NULL DEFAULT 'created',
        tx_hash varchar(128),
        expires_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_mint_intents_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_mint_intents_requested_by_user_id FOREIGN KEY (requested_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
        CONSTRAINT chk_mint_intents_royalty_bps CHECK (royalty_bps BETWEEN 0 AND 1000)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_nfts (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        chain_id integer NOT NULL,
        contract_address varchar(128) NOT NULL,
        token_id varchar(96),
        creator_wallet_address varchar(128) NOT NULL,
        current_owner_wallet_address varchar(128),
        metadata_uri text NOT NULL,
        metadata_hash varchar(66) NOT NULL,
        royalty_bps integer NOT NULL DEFAULT 0,
        mint_tx_hash varchar(128),
        mint_status text NOT NULL DEFAULT 'not_minted',
        minted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_nfts_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT uq_artwork_nfts_chain_contract_token UNIQUE (chain_id, contract_address, token_id),
        CONSTRAINT uq_artwork_nfts_artwork_chain_contract UNIQUE (artwork_id, chain_id, contract_address)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE blockchain_transactions (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid,
        artwork_id uuid,
        order_id uuid,
        chain_id integer NOT NULL,
        contract_address varchar(128),
        tx_hash varchar(128),
        nonce bigint,
        action text NOT NULL,
        status text NOT NULL,
        from_address varchar(128),
        to_address varchar(128),
        request_payload jsonb,
        receipt_payload jsonb,
        block_number bigint,
        confirmations integer NOT NULL DEFAULT 0,
        failure_reason text,
        submitted_at timestamptz,
        confirmed_at timestamptz,
        finalized_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_blockchain_transactions_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_blockchain_transactions_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE SET NULL,
        CONSTRAINT fk_blockchain_transactions_order_id FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE blockchain_events (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        chain_id integer NOT NULL,
        contract_address varchar(128) NOT NULL,
        event_name text NOT NULL,
        tx_hash varchar(128) NOT NULL,
        block_number bigint NOT NULL,
        log_index integer NOT NULL,
        payload jsonb NOT NULL,
        processed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_blockchain_events_chain_tx_log UNIQUE (chain_id, tx_hash, log_index)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE indexer_cursors (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        chain_id integer NOT NULL,
        contract_address varchar(128) NOT NULL,
        event_group text NOT NULL,
        last_processed_block bigint NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_indexer_cursors_chain_contract_group UNIQUE (chain_id, contract_address, event_group)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_mint_intents_artwork_id ON mint_intents(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_mint_intents_requested_by_user_id ON mint_intents(requested_by_user_id)`);
    await queryRunner.query(`CREATE INDEX idx_mint_intents_status ON mint_intents(status)`);
    await queryRunner.query(`CREATE UNIQUE INDEX idx_mint_intents_tx_hash ON mint_intents(tx_hash) WHERE tx_hash IS NOT NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX idx_mint_intents_one_active ON mint_intents(artwork_id, chain_id, contract_address) WHERE status IN ('created', 'tx_submitted', 'tx_pending', 'tx_confirmed', 'event_indexed')`);
    await queryRunner.query(`CREATE INDEX idx_artwork_nfts_artwork_id ON artwork_nfts(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_nfts_owner ON artwork_nfts(current_owner_wallet_address)`);
    await queryRunner.query(`CREATE UNIQUE INDEX idx_blockchain_transactions_tx_hash ON blockchain_transactions(tx_hash) WHERE tx_hash IS NOT NULL`);
    await queryRunner.query(`CREATE INDEX idx_blockchain_transactions_artwork_id ON blockchain_transactions(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_blockchain_transactions_status ON blockchain_transactions(status)`);
    await queryRunner.query(`CREATE INDEX idx_blockchain_transactions_action ON blockchain_transactions(action)`);
    await queryRunner.query(`CREATE INDEX idx_blockchain_events_contract ON blockchain_events(chain_id, contract_address)`);
    await queryRunner.query(`CREATE INDEX idx_blockchain_events_name ON blockchain_events(event_name)`);
    await queryRunner.query(`CREATE INDEX idx_blockchain_events_block ON blockchain_events(block_number)`);
    await queryRunner.query(`CREATE INDEX idx_indexer_cursors_contract ON indexer_cursors(chain_id, contract_address)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS indexer_cursors`);
    await queryRunner.query(`DROP TABLE IF EXISTS blockchain_events`);
    await queryRunner.query(`DROP TABLE IF EXISTS blockchain_transactions`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_nfts`);
    await queryRunner.query(`DROP TABLE IF EXISTS mint_intents`);
    await queryRunner.query(`ALTER TABLE artworks DROP COLUMN IF EXISTS current_owner_wallet_address`);
    await queryRunner.query(`ALTER TABLE artworks DROP COLUMN IF EXISTS provenance_status`);
    await queryRunner.query(`ALTER TABLE artworks DROP COLUMN IF EXISTS mint_status`);
  }
}
