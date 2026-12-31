ALTER TABLE audit_events DROP CONSTRAINT audit_events_company_id_fkey;
ALTER TABLE audit_events DROP CONSTRAINT audit_events_actor_super_admin_id_fkey;
ALTER TABLE audit_events DROP CONSTRAINT audit_company_actor_fk;
ALTER TABLE company_users DROP CONSTRAINT company_users_company_id_fkey;
ALTER TABLE company_features DROP CONSTRAINT company_features_company_id_fkey;

ALTER TABLE companies
    ALTER COLUMN id TYPE VARCHAR(36) USING id::text;
ALTER TABLE company_users
    ALTER COLUMN id TYPE VARCHAR(36) USING id::text,
    ALTER COLUMN company_id TYPE VARCHAR(36) USING company_id::text;
ALTER TABLE super_admins
    ALTER COLUMN id TYPE VARCHAR(36) USING id::text;
ALTER TABLE company_features
    ALTER COLUMN company_id TYPE VARCHAR(36) USING company_id::text;
ALTER TABLE audit_events
    ALTER COLUMN id TYPE VARCHAR(36) USING id::text,
    ALTER COLUMN company_id TYPE VARCHAR(36) USING company_id::text,
    ALTER COLUMN actor_user_id TYPE VARCHAR(36) USING actor_user_id::text,
    ALTER COLUMN actor_super_admin_id TYPE VARCHAR(36) USING actor_super_admin_id::text,
    ALTER COLUMN entity_id TYPE VARCHAR(36) USING entity_id::text,
    ALTER COLUMN details TYPE TEXT USING details::text;

ALTER TABLE company_users
    ADD CONSTRAINT company_users_company_id_fkey
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;
ALTER TABLE company_features
    ADD CONSTRAINT company_features_company_id_fkey
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;
ALTER TABLE audit_events
    ADD CONSTRAINT audit_events_company_id_fkey
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT,
    ADD CONSTRAINT audit_events_actor_super_admin_id_fkey
    FOREIGN KEY (actor_super_admin_id) REFERENCES super_admins(id) ON DELETE RESTRICT,
    ADD CONSTRAINT audit_company_actor_fk
    FOREIGN KEY (company_id, actor_user_id)
    REFERENCES company_users (company_id, id) ON DELETE RESTRICT;
