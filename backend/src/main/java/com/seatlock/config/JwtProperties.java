package com.seatlock.config;

import java.nio.charset.StandardCharsets;
import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * JWT settings. The secret is supplied through the {@code JWT_SECRET}
 * environment variable and must contain at least 32 bytes of entropy.
 */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(
		@NotBlank(message = "JWT_SECRET must be set") String secret,
		@NotBlank String issuer,
		@NotNull Duration accessTokenTtl) {

	public JwtProperties {
		if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
			throw new IllegalArgumentException("JWT_SECRET must be at least 32 bytes long");
		}
		if (accessTokenTtl == null || accessTokenTtl.isZero() || accessTokenTtl.isNegative()) {
			throw new IllegalArgumentException("JWT_ACCESS_TOKEN_TTL must be a positive duration");
		}
		if (issuer == null || issuer.isBlank()) {
			throw new IllegalArgumentException("JWT_ISSUER must not be blank");
		}
	}
}
