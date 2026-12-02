/**
 * Confirmed reservations created from active holds.
 *
 * Confirmation is idempotent: the server derives a request hash, stores it with
 * the {@code (user_id, idempotency_key)} pair, and unique constraints back the
 * check. Inventory changes lock the event row first, then the hold or booking
 * row.
 */
package com.seatlock.booking;
