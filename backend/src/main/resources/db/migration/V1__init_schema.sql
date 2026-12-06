-- ComptaFlow AI — Phase 4A Initial Relational Schema
-- Compatible with PostgreSQL 16+

CREATE TABLE users (
    id UUID PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    role VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    initials VARCHAR(8) NOT NULL,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL,
    last_login_at TIMESTAMP
);

CREATE TABLE role_permissions (
    id UUID PRIMARY KEY,
    role VARCHAR(30) NOT NULL,
    permission_key VARCHAR(80) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uk_role_permission UNIQUE (role, permission_key)
);

CREATE TABLE accountant_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    title VARCHAR(120) NOT NULL,
    specialty VARCHAR(255) NOT NULL,
    status VARCHAR(30) NOT NULL,
    pending_tasks INTEGER NOT NULL DEFAULT 0,
    validations_completed INTEGER NOT NULL DEFAULT 0,
    avg_processing_minutes INTEGER NOT NULL DEFAULT 15,
    accuracy_score NUMERIC(5, 2) NOT NULL DEFAULT 98.00
);

CREATE TABLE client_companies (
    id UUID PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    matricule_fiscal VARCHAR(40) NOT NULL UNIQUE,
    tax_regime VARCHAR(120) NOT NULL,
    rne_number VARCHAR(40) NOT NULL,
    sector VARCHAR(120) NOT NULL,
    contact_person VARCHAR(150) NOT NULL,
    email VARCHAR(180) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    city VARCHAR(120) NOT NULL,
    status VARCHAR(40) NOT NULL,
    monthly_volume_tnd NUMERIC(15, 3) NOT NULL DEFAULT 0.000,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE accountant_client_assignments (
    id UUID PRIMARY KEY,
    accountant_id UUID NOT NULL REFERENCES accountant_profiles(id),
    company_id UUID NOT NULL REFERENCES client_companies(id),
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    assigned_at TIMESTAMP NOT NULL,
    CONSTRAINT uk_accountant_company UNIQUE (accountant_id, company_id)
);

CREATE TABLE user_company_memberships (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    company_id UUID NOT NULL REFERENCES client_companies(id),
    membership_role VARCHAR(40) NOT NULL DEFAULT 'OWNER',
    CONSTRAINT uk_user_company UNIQUE (user_id, company_id)
);

CREATE TABLE documents (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES client_companies(id),
    uploaded_by_user_id UUID REFERENCES users(id),
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(16) NOT NULL,
    file_size VARCHAR(40) NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    storage_provider VARCHAR(40) NOT NULL DEFAULT 'LOCAL',
    category VARCHAR(40) NOT NULL,
    status VARCHAR(30) NOT NULL,
    amount_tnd NUMERIC(15, 3),
    tax_id VARCHAR(50),
    summary TEXT NOT NULL,
    upload_date DATE NOT NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE client_requests (
    id UUID PRIMARY KEY,
    reference_code VARCHAR(32) NOT NULL UNIQUE,
    company_id UUID NOT NULL REFERENCES client_companies(id),
    assigned_accountant_id UUID REFERENCES accountant_profiles(id),
    created_by_user_id UUID REFERENCES users(id),
    subject VARCHAR(255) NOT NULL,
    category VARCHAR(120) NOT NULL,
    request_type VARCHAR(60) NOT NULL,
    period_label VARCHAR(80),
    priority VARCHAR(20) NOT NULL,
    status VARCHAR(40) NOT NULL,
    original_message TEXT NOT NULL,
    ai_interpretation TEXT,
    suggested_response TEXT,
    date_received DATE NOT NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE request_documents (
    id UUID PRIMARY KEY,
    request_id UUID NOT NULL REFERENCES client_requests(id),
    document_id UUID NOT NULL REFERENCES documents(id),
    CONSTRAINT uk_request_document UNIQUE (request_id, document_id)
);

CREATE TABLE missing_document_requests (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES client_companies(id),
    request_id UUID NOT NULL REFERENCES client_requests(id),
    requested_by_accountant_id UUID NOT NULL REFERENCES accountant_profiles(id),
    document_name VARCHAR(200) NOT NULL,
    reason TEXT NOT NULL,
    requested_at DATE NOT NULL,
    deadline DATE,
    status VARCHAR(30) NOT NULL,
    uploaded_document_id UUID REFERENCES documents(id),
    uploaded_at DATE
);

CREATE TABLE client_messages (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES client_companies(id),
    accountant_id UUID REFERENCES accountant_profiles(id),
    request_id UUID REFERENCES client_requests(id),
    sender_user_id UUID NOT NULL REFERENCES users(id),
    sender_role VARCHAR(30) NOT NULL,
    content TEXT NOT NULL,
    attachment_document_id UUID REFERENCES documents(id),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at TIMESTAMP NOT NULL
);

CREATE TABLE request_timeline_events (
    id UUID PRIMARY KEY,
    request_id UUID NOT NULL REFERENCES client_requests(id),
    step_key VARCHAR(50) NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    step_status VARCHAR(30) NOT NULL,
    actor_label VARCHAR(120) NOT NULL,
    event_timestamp VARCHAR(60) NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE TABLE monitoring_events (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    actor_name VARCHAR(150) NOT NULL,
    actor_role VARCHAR(30) NOT NULL,
    category VARCHAR(40) NOT NULL,
    action VARCHAR(200) NOT NULL,
    target VARCHAR(255) NOT NULL,
    details TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL,
    ip_address VARCHAR(64),
    occurred_at TIMESTAMP NOT NULL
);

CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    recipient_user_id UUID NOT NULL REFERENCES users(id),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    route VARCHAR(150) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE platform_settings (
    id UUID PRIMARY KEY,
    platform_name VARCHAR(120) NOT NULL,
    support_email VARCHAR(180) NOT NULL,
    default_currency VARCHAR(10) NOT NULL,
    default_language VARCHAR(8) NOT NULL,
    ocr_confidence_threshold INTEGER NOT NULL,
    ai_auto_pre_classify BOOLEAN NOT NULL,
    require_human_validation BOOLEAN NOT NULL,
    email_notifications BOOLEAN NOT NULL,
    critical_anomaly_alerts BOOLEAN NOT NULL,
    audit_retention_years INTEGER NOT NULL,
    document_retention_years INTEGER NOT NULL,
    mfa_required BOOLEAN NOT NULL,
    session_timeout_minutes INTEGER NOT NULL,
    allow_client_self_upload BOOLEAN NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE TABLE revoked_tokens (
    jti VARCHAR(64) PRIMARY KEY,
    revoked_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_documents_company ON documents(company_id);
CREATE INDEX idx_requests_company ON client_requests(company_id);
CREATE INDEX idx_requests_accountant ON client_requests(assigned_accountant_id);
CREATE INDEX idx_missing_docs_company ON missing_document_requests(company_id);
CREATE INDEX idx_messages_company ON client_messages(company_id);
CREATE INDEX idx_monitoring_occurred ON monitoring_events(occurred_at);
CREATE INDEX idx_notifications_recipient ON notifications(recipient_user_id);
