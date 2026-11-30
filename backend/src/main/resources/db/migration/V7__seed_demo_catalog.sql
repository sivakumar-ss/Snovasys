-- Seed demo catalog for the hackathon milestone.

insert into users (id, name, email, password_hash, role)
values (
    '00000000-0000-0000-0000-000000000001',
    'SeatLock Demo Organizer',
    'organizer@seatlock.test',
    '$2a$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345',
    'ORGANIZER'
)
on conflict (id) do nothing;

insert into events (id, name, description, venue, event_date, capacity, created_by) values
('10000000-0000-0000-0000-000000000001', 'The Last Laugh Comedy Night',
 'A night of stand-up comedy featuring local and touring comedians.',
 'The Velvet Room, Austin', now() + interval '5 days', 220,
 '00000000-0000-0000-0000-000000000001'),
('10000000-0000-0000-0000-000000000002', 'Neon Nights: Aurora Live',
 'Synth-pop under the lights with Aurora and special guests.',
 'The Fillmore, San Francisco', now() + interval '12 days', 1800,
 '00000000-0000-0000-0000-000000000001'),
('10000000-0000-0000-0000-000000000003', 'Chef''s Table: Tasting Menu',
 'An intimate twelve-course tasting menu with the chef.',
 'Maison Verte, New York', now() + interval '3 days', 24,
 '00000000-0000-0000-0000-000000000001'),
('10000000-0000-0000-0000-000000000004', 'Riverside Jazz Festival',
 'A weekend of jazz by the river.',
 'Riverside Park, Chicago', now() + interval '20 days', 5000,
 '00000000-0000-0000-0000-000000000001'),
('10000000-0000-0000-0000-000000000005', 'Indie Film Premiere: The Long Way Home',
 'Premiere screening followed by a Q&A with the director.',
 'The Paramount, Los Angeles', now() + interval '8 days', 320,
 '00000000-0000-0000-0000-000000000001'),
('10000000-0000-0000-0000-000000000006', 'Midnight Food Market',
 'Street food, live music, and late-night bites.',
 'Night Market Square, Austin', now() + interval '2 days', 800,
 '00000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;
