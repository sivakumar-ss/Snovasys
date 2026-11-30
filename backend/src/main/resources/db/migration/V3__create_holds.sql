-- SeatLock holds (short-lived seat reservations).
-- A hold reserves `quantity` seats for `user_id` until `expires_at`. The
-- future booking flow converts an ACTIVE, non-expired hold into a booking.
-- Expired holds (status = EXPIRED, or ACTIVE with expires_at <= now()) are
-- excluded from every inventory calculation.

create table holds (
    id          uuid primary key default gen_random_uuid(),
    event_id    uuid        not null,
    user_id     uuid        not null,
    quantity    integer     not null,
    status      varchar(20) not null,
    expires_at  timestamptz not null,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    constraint ck_holds_quantity check (quantity > 0),
    constraint ck_holds_status check (status in ('ACTIVE', 'CONFIRMED', 'CANCELLED', 'EXPIRED')),
    constraint fk_holds_event foreign key (event_id)
        references events (id) on delete cascade,
    constraint fk_holds_user foreign key (user_id)
        references users (id) on delete cascade
);

comment on table holds is 'Short-lived seat reservations. Status drives inventory inclusion.';

create index ix_holds_event_id on holds (event_id);
create index ix_holds_user_id on holds (user_id);
create index ix_holds_event_status on holds (event_id, status);
create index ix_holds_expires_at on holds (expires_at);
create index ix_holds_active_lookup on holds (event_id, status, expires_at);
