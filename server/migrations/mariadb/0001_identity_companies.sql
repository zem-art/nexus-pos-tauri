CREATE TABLE companies (
    id CHAR(36) NOT NULL PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    business_type VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT companies_business_type_check CHECK (
        business_type IN (
            'retail', 'fashion', 'food_beverage', 'electronics',
            'building_automotive', 'pharmacy', 'services', 'other'
        )
    ),
    CONSTRAINT companies_status_check CHECK (status IN ('active', 'suspended')),
    UNIQUE KEY companies_id_code_unique (id, code)
) ENGINE=InnoDB;

CREATE TABLE company_users (
    id CHAR(36) NOT NULL PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    username VARCHAR(64) NOT NULL,
    display_name VARCHAR(160) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(16) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT company_users_role_check CHECK (
        role IN ('owner', 'admin', 'cashier', 'warehouse')
    ),
    UNIQUE KEY company_users_company_username_unique (company_id, username),
    UNIQUE KEY company_users_company_id_unique (company_id, id),
    CONSTRAINT company_users_company_fk
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE super_admins (
    id CHAR(36) NOT NULL PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    display_name VARCHAR(160) NOT NULL,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;

CREATE TABLE company_features (
    company_id CHAR(36) NOT NULL,
    feature_key VARCHAR(48) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (company_id, feature_key),
    CONSTRAINT company_features_company_fk
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE audit_events (
    id CHAR(36) NOT NULL PRIMARY KEY,
    company_id CHAR(36),
    actor_user_id CHAR(36),
    actor_super_admin_id CHAR(36),
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id CHAR(36),
    details LONGTEXT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY audit_events_company_created_idx (company_id, created_at),
    CONSTRAINT audit_events_company_fk
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT,
    CONSTRAINT audit_events_superadmin_fk
        FOREIGN KEY (actor_super_admin_id) REFERENCES super_admins(id) ON DELETE RESTRICT,
    CONSTRAINT audit_events_company_actor_fk
        FOREIGN KEY (company_id, actor_user_id)
        REFERENCES company_users (company_id, id) ON DELETE RESTRICT,
    CONSTRAINT audit_events_actor_check CHECK (
        (company_id IS NULL AND actor_user_id IS NULL AND actor_super_admin_id IS NOT NULL)
        OR
        (company_id IS NOT NULL AND actor_user_id IS NOT NULL AND actor_super_admin_id IS NULL)
    )
) ENGINE=InnoDB;
