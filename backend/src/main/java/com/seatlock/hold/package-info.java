/**
 * Short-lived seat reservations and their expiry.
 *
 * Holds are quantity-based. Every inventory mutation locks the event row before
 * computing usage; expired {@code ACTIVE} holds are excluded by the
 * {@code expires_at > now()} predicate, and a scheduled sweeper flips overdue
 * holds to {@code EXPIRED}.
 */
package com.seatlock.hold;
