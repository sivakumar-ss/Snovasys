package com.seatlock.common.api;

import java.time.Instant;
import java.util.List;

import org.slf4j.MDC;

import com.seatlock.common.web.TraceIdFilter;
import com.seatlock.exception.ErrorCode;

/**
 * Standard error envelope. Every failure, including security filter failures,
 * uses this shape so clients only need one error parser.
 */
public record ErrorResponse(boolean success, ApiError error) {

	public static ErrorResponse of(ErrorCode code, String message, List<ValidationError> details, String path) {
		String traceId = MDC.get(TraceIdFilter.MDC_KEY);
		ApiError apiError = new ApiError(
				code.name(),
				message,
				details == null ? List.of() : List.copyOf(details),
				path,
				traceId,
				Instant.now());
		return new ErrorResponse(false, apiError);
	}

	public record ApiError(
			String code,
			String message,
			List<ValidationError> details,
			String path,
			String traceId,
			Instant timestamp) {
	}
}
