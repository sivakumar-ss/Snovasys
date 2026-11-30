-- SeatLock idempotency keys.
-- Stores the result of a booking request keyed by (user_id, idempotency_key)
-- so that retries of the same request return the original booking instead of
-- creating a duplicate. request_hash guards against reusing a key with a
-- different payload.

create table idempotency_keys (
    id                uuid primary key default gen_random_uuid(),
    user_id           uuid        not null,
    idempotency_key   varchar(128) not null,
    request_hash      varchar(128) not null,
    booking_id        uuid,
    created_at        timestamptz not null default now(),
    updated_at        timestamptz not null default now(),
    constraint ux_idempotency_user_key unique (user_id, idempotency_key),
    constraint fk_idempotency_user foreign key (user_id)
        references users (id) on delete cascade,
    constraint fk_idempotency_booking foreign key (booking_id)
        references bookings (id) on delete set null
);

comment on table idempotency_keys is 'Idempotency store for booking requests.';

create index ix_idempotency_booking_id on idempotency_keys (booking_id);
create index ix_idempotency_created_at on idempotency_keys (created_at);
