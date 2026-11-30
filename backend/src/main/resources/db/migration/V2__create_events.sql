-- SeatLock event catalog.
-- `capacity` is the hard ceiling for the number of seats that may be held or
-- booked for an event. Inventory is never stored as a cached counter; it is
-- derived from holds and bookings inside a transaction that locks this row.

create table events (
    id          uuid primary key default gen_random_uuid(),
    name        varchar(200) not null,
    description varchar(4000),
    venue       varchar(240) not null,
    event_date  timestamptz  not null,
    capacity    integer      not null,
    created_by  uuid         not null,
    created_at  timestamptz  not null default now(),
    updated_at  timestamptz  not null default now(),
    constraint ck_events_capacity check (capacity > 0),
    constraint fk_events_created_by foreign key (created_by)
        references users (id) on delete restrict
);

comment on table events is 'Published events. capacity is the single source of truth for seat limits.';

create index ix_events_event_date on events (event_date);
create index ix_events_created_by on events (created_by);
create index ix_events_name on events (lower(name));
