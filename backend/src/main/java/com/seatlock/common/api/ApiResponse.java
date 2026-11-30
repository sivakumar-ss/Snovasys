package com.seatlock.common.api;

import java.time.Instant;

/**
 * Standard success envelope for every SeatLock API response.
 *
 * @param success always {@code true}
 * @param data the response payload
 * @param timestamp server time when the response was produced
 */
public record ApiResponse<T>(boolean success, T data, Instant timestamp) {

	public static <T> ApiResponse<T> ok(T data) {
		return new ApiResponse<>(true, data, Instant.now());
	}
}
