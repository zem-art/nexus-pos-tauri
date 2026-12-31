CREATE TABLE companies (
    id UUID PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    business_type VARCHAR(32) NOT NULL CHECK (
        business_type IN (
            'retail', 'fashion', 'food_beverage', 'electronics',
            'building_automotive', 'pharmacy', 'services', 'other'
        )
    ),
    status VARCHAR(16) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, code)
);

CREATE TABLE company_users (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    username VARCHAR(64) NOT NULL,
    display_name VARCHAR(160) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(16) NOT NULL
        CHECK (role IN ('owner', 'admin', 'cashier', 'warehouse')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, username),
    UNIQUE (company_id, id)
);

CREATE TABLE super_admins (
    id UUID PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    display_name VARCHAR(160) NOT NULL,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE company_features (
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    feature_key VARCHAR(48) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (company_id, feature_key)
);

CREATE TABLE audit_events (
    id UUID PRIMARY KEY,
    company_id UUID REFERENCES companies(id) ON DELETE RESTRICT,
    actor_user_id UUID,
    actor_super_admin_id UUID REFERENCES super_admins(id) ON DELETE RESTRICT,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id UUID,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT audit_company_actor_fk
        FOREIGN KEY (company_id, actor_user_id)
        REFERENCES company_users (company_id, id) ON DELETE RESTRICT,
    CHECK (
        (company_id IS NULL AND actor_user_id IS NULL AND actor_super_admin_id IS NOT NULL)
        OR
        (company_id IS NOT NULL AND actor_user_id IS NOT NULL AND actor_super_admin_id IS NULL)
    )
);

CREATE INDEX audit_events_company_created_idx
    ON audit_events (company_id, created_at DESC);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies FORCE ROW LEVEL SECURITY;
ALTER TABLE company_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_users FORCE ROW LEVEL SECURITY;
ALTER TABLE super_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE super_admins FORCE ROW LEVEL SECURITY;
ALTER TABLE company_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_features FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;

CREATE POLICY companies_tenant_policy ON companies
    USING (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR id::text = current_setting('app.company_id', TRUE)
        OR (
            current_setting('app.login_company_code', TRUE) IS NOT NULL
            AND code = current_setting('app.login_company_code', TRUE)
        )
    )
    WITH CHECK (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR id::text = current_setting('app.company_id', TRUE)
    );

CREATE POLICY company_users_tenant_policy ON company_users
    USING (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR company_id::text = current_setting('app.company_id', TRUE)
        OR company_id::text = current_setting('app.login_company_id', TRUE)
    )
    WITH CHECK (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR company_id::text = current_setting('app.company_id', TRUE)
    );

CREATE POLICY super_admins_login_policy ON super_admins
    USING (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR (
            current_setting('app.superadmin_login_username', TRUE) IS NOT NULL
            AND username = current_setting('app.superadmin_login_username', TRUE)
        )
    )
    WITH CHECK (current_setting('app.is_super_admin', TRUE) = 'true');

CREATE POLICY company_features_tenant_policy ON company_features
    USING (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR company_id::text = current_setting('app.company_id', TRUE)
    )
    WITH CHECK (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR company_id::text = current_setting('app.company_id', TRUE)
    );

CREATE POLICY audit_events_tenant_policy ON audit_events
    USING (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR company_id::text = current_setting('app.company_id', TRUE)
    )
    WITH CHECK (
        current_setting('app.is_super_admin', TRUE) = 'true'
        OR company_id::text = current_setting('app.company_id', TRUE)
    );
