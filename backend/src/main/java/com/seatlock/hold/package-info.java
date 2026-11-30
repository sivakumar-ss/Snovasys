/**
 * Reservation holds are intentionally not implemented in the current
 * milestone.
 *
 * The future hold workflow will:
 * <ul>
 *   <li>create a short-lived hold against one or more ticket types,</li>
 *   <li>reserve inventory with a single conditional update using the
 *       {@code version} column in {@code ticket_inventory},</li>
 *   <li>publish expiry events so held inventory is released exactly once, and</li>
 *   <li>convert a valid hold into a booking in the same transaction.</li>
 * </ul>
 */
package com.seatlock.hold;
