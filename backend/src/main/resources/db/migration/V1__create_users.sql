-- SeatLock identity schema.
-- Accounts are authenticated with JWT access tokens. Passwords are stored as
-- BCrypt hashes; the application never persists plaintext passwords.

create table users (
    id             uuid primary key default gen_random_uuid(),
    name           varchar(120) not null,
    email          varchar(254) not null,
    password_hash  varchar(100) not null,
    role           varchar(20)  not null,
    created_at     timestamptz  not null default now(),
    updated_at     timestamptz  not null default now(),
    constraint ck_users_role check (role in ('USER', 'ORGANIZER', 'ADMIN')),
    constraint ux_users_email unique (email)
);

comment on table users is 'Application accounts. email is unique and stored lowercased by the application.';

create index ix_users_role on users (role);
