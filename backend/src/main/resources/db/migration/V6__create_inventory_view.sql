-- Reporting view for live inventory.
-- Available seats = capacity - active (non-expired) holds - confirmed bookings.
-- Expired holds are excluded both by status and by expires_at.

create or replace view event_inventory as
select
    e.id                                                          as event_id,
    e.capacity                                                    as capacity,
    coalesce(h.active_held, 0)                                    as active_held,
    coalesce(b.confirmed_booked, 0)                               as confirmed_booked,
    e.capacity - coalesce(h.active_held, 0) - coalesce(b.confirmed_booked, 0) as available
from events e
left join (
    select event_id, sum(quantity) as active_held
    from holds
    where status = 'ACTIVE'
      and expires_at > now()
    group by event_id
) h on h.event_id = e.id
left join (
    select event_id, sum(quantity) as confirmed_booked
    from bookings
    where status = 'CONFIRMED'
    group by event_id
) b on b.event_id = e.id;

comment on view event_inventory is 'Live, expired-hold-aware seat availability per event.';
