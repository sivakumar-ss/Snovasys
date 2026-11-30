package com.seatlock.config;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

import jakarta.validation.constraints.NotEmpty;

@ConfigurationProperties(prefix = "app.cors")
public record CorsProperties(
		@NotEmpty List<String> allowedOrigins,
		@NotEmpty List<String> allowedMethods,
		@NotEmpty List<String> allowedHeaders,
		List<String> exposedHeaders,
		long maxAgeSeconds) {
}
