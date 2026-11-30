-- SeatLock bookings (confirmed reservations).
-- Every booking is created from exactly one hold (hold_id is unique), so a
-- hold can never be booked twice. `quantity` is copied from the hold at
-- confirmation time and counts against event capacity.

create table bookings (
    id                 uuid primary key default gen_random_uuid(),
    hold_id            uuid        not null,
    event_id           uuid        not null,
    user_id            uuid        not null,
    quantity           integer     not null,
    status             varchar(20) not null,
    booking_reference  varchar(64) not null,
    created_at         timestamptz not null default now(),
    updated_at         timestamptz not null default now(),
    cancelled_at       timestamptz,
    constraint ck_bookings_quantity check (quantity > 0),
    constraint ck_bookings_status check (status in ('CONFIRMED', 'CANCELLED')),
    constraint ux_bookings_hold_id unique (hold_id),
    constraint ux_bookings_reference unique (booking_reference),
    constraint fk_bookings_hold foreign key (hold_id)
        references holds (id) on delete restrict,
    constraint fk_bookings_event foreign key (event_id)
        references events (id) on delete restrict,
    constraint fk_bookings_user foreign key (user_id)
        references users (id) on delete restrict
);

comment on table bookings is 'Confirmed reservations. hold_id is unique, guaranteeing one booking per hold.';

create index ix_bookings_event_id on bookings (event_id);
create index ix_bookings_user_id on bookings (user_id);
create index ix_bookings_status on bookings (status);
create index ix_bookings_created_at on bookings (created_at);
