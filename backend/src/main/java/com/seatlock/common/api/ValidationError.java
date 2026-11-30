package com.seatlock.common.api;

/**
 * Field-level validation detail returned with a 400 response.
 */
public record ValidationError(String field, String message) {
}
