package com.seatlock.exception;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import com.seatlock.common.api.ErrorResponse;
import com.seatlock.common.api.ValidationError;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;

@RestControllerAdvice
public class GlobalExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	@ExceptionHandler(ApiException.class)
	public ResponseEntity<ErrorResponse> handleApiException(ApiException exception, HttpServletRequest request) {
		return build(exception.getErrorCode(), exception.getMessage(), List.of(), request);
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException exception,
			HttpServletRequest request) {
		List<ValidationError> details = exception.getBindingResult().getFieldErrors().stream()
				.map(this::toValidationError)
				.distinct()
				.toList();

		if (details.isEmpty()) {
			details = exception.getBindingResult().getGlobalErrors().stream()
					.map(error -> new ValidationError(error.getObjectName(), defaultMessage(error.getDefaultMessage())))
					.distinct()
					.toList();
		}

		return build(ErrorCode.VALIDATION_FAILED, "Request validation failed", details, request);
	}

	@ExceptionHandler(ConstraintViolationException.class)
	public ResponseEntity<ErrorResponse> handleConstraintViolation(ConstraintViolationException exception,
			HttpServletRequest request) {
		List<ValidationError> details = exception.getConstraintViolations().stream()
				.map(violation -> new ValidationError(
						violation.getPropertyPath().toString(),
						defaultMessage(violation.getMessage())))
				.distinct()
				.toList();
		return build(ErrorCode.VALIDATION_FAILED, "Request validation failed", details, request);
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	public ResponseEntity<ErrorResponse> handleUnreadableMessage(HttpServletRequest request) {
		return build(ErrorCode.BAD_REQUEST, "The request body is malformed or contains unsupported values.",
				List.of(), request);
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	public ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException exception,
			HttpServletRequest request) {
		return build(ErrorCode.BAD_REQUEST,
				"Parameter '%s' has an invalid value.".formatted(exception.getName()), List.of(), request);
	}

	@ExceptionHandler(MissingServletRequestParameterException.class)
	public ResponseEntity<ErrorResponse> handleMissingParameter(MissingServletRequestParameterException exception,
			HttpServletRequest request) {
		return build(ErrorCode.BAD_REQUEST,
				"Required parameter '%s' is missing.".formatted(exception.getParameterName()), List.of(), request);
	}

	@ExceptionHandler(MissingRequestHeaderException.class)
	public ResponseEntity<ErrorResponse> handleMissingHeader(MissingRequestHeaderException exception,
			HttpServletRequest request) {
		return build(ErrorCode.BAD_REQUEST,
				"Required header '%s' is missing.".formatted(exception.getHeaderName()), List.of(), request);
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	public ResponseEntity<ErrorResponse> handleMethodNotAllowed(HttpServletRequest request) {
		return build(ErrorCode.METHOD_NOT_ALLOWED, "The HTTP method is not supported for this endpoint.",
				List.of(), request);
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	public ResponseEntity<ErrorResponse> handleUnsupportedMediaType(HttpServletRequest request) {
		return build(ErrorCode.UNSUPPORTED_MEDIA_TYPE, "The request media type is not supported.",
				List.of(), request);
	}

	@ExceptionHandler({ NoResourceFoundException.class, NoHandlerFoundException.class })
	public ResponseEntity<ErrorResponse> handleNoResource(HttpServletRequest request) {
		return build(ErrorCode.NOT_FOUND, "The requested resource was not found.", List.of(), request);
	}

	@ExceptionHandler(AuthenticationException.class)
	public ResponseEntity<ErrorResponse> handleAuthentication(HttpServletRequest request) {
		return build(ErrorCode.UNAUTHORIZED, "Invalid email or password.", List.of(), request);
	}

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<ErrorResponse> handleAccessDenied(HttpServletRequest request) {
		return build(ErrorCode.FORBIDDEN, "You do not have permission to access this resource.",
				List.of(), request);
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	public ResponseEntity<ErrorResponse> handleDataIntegrity(DataIntegrityViolationException exception,
			HttpServletRequest request) {
		log.warn("Data integrity violation while processing {}", request.getRequestURI(), exception);
		return build(ErrorCode.CONFLICT, "The request conflicts with existing data.", List.of(), request);
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<ErrorResponse> handleUnexpected(Exception exception, HttpServletRequest request) {
		log.error("Unhandled exception while processing {} {}", request.getMethod(), request.getRequestURI(),
				exception);
		return build(ErrorCode.INTERNAL_ERROR, "An unexpected error occurred. Please try again.", List.of(), request);
	}

	private ValidationError toValidationError(FieldError fieldError) {
		return new ValidationError(fieldError.getField(), defaultMessage(fieldError.getDefaultMessage()));
	}

	private String defaultMessage(String message) {
		return message == null || message.isBlank() ? "Invalid value." : message;
	}

	private ResponseEntity<ErrorResponse> build(ErrorCode code, String message, List<ValidationError> details,
			HttpServletRequest request) {
		HttpStatus status = code.status();
		return ResponseEntity.status(status)
				.body(ErrorResponse.of(code, message, details, request.getRequestURI()));
	}
}
