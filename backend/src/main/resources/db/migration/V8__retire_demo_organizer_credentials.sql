-- Retire the seeded demo organizer credential without changing V1-V7.
--
-- The six demo events stay owned by this account so the catalog and any
-- existing booking history are preserved. The account is demoted to USER and
-- its password hash is replaced with a BCrypt hash (cost 12, matching the
-- application's PasswordEncoder) of a random value that was discarded. It
-- cannot be used to sign in.
--
-- Provision a real organizer with the application bootstrap instead:
--   BOOTSTRAP_ORGANIZER_ENABLED=true
--   BOOTSTRAP_ORGANIZER_EMAIL=<registered account email>
--   BOOTSTRAP_ORGANIZER_PASSWORD=<only when creating a new account>
-- Remove the bootstrap variables and restart after the account is promoted
-- or created.

update users
set name = 'SeatLock Demo Catalog',
    password_hash = '$2a$12$Yp6d1s66zGPgE/a3BxFytemDlOP7lsCpXSrDxxS5P30VEycTBNbMK',
    role = 'USER',
    updated_at = now()
where id = '00000000-0000-0000-0000-000000000001'
  and email = 'organizer@seatlock.test'
  and password_hash = '$2a$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345';
