package com.seatlock.exception;

import org.springframework.http.HttpStatus;

/**
 * Base type for expected, client-facing failures. Unexpected exceptions are
 * translated to a 500 by {@link GlobalExceptionHandler}.
 */
public class ApiException extends RuntimeException {

	private final ErrorCode errorCode;

	public ApiException(ErrorCode errorCode, String message) {
		super(message);
		this.errorCode = errorCode;
	}

	public ApiException(ErrorCode errorCode, String message, Throwable cause) {
		super(message, cause);
		this.errorCode = errorCode;
	}

	public ErrorCode getErrorCode() {
		return errorCode;
	}

	public HttpStatus getStatus() {
		return errorCode.status();
	}
}
