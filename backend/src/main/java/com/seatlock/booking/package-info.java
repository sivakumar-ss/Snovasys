/**
 * Bookings are intentionally not implemented in the current milestone.
 *
 * A booking will only be created after a hold has been successfully claimed.
 * The workflow will be idempotent, use database constraints to prevent
 * overselling, and record an immutable audit trail of state transitions.
 */
package com.seatlock.booking;
