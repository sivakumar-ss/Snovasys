package com.seatlock.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.seatlock.config.JwtProperties;
import com.seatlock.user.Role;

class JwtServiceTest {

	private static final String SECRET = "unit-test-seatlock-jwt-secret-that-is-long-enough";
	private static final Instant NOW = Instant.now();

	private final JwtService jwtService = new JwtService(
			new JwtProperties(SECRET, "seatlock-test", Duration.ofHours(2)),
			Clock.fixed(NOW, ZoneOffset.UTC));

	@Test
	void issuesAndParsesAnAccessToken() {
		UUID userId = UUID.randomUUID();

		JwtService.IssuedAccessToken issued = jwtService.issueAccessToken(userId, "ada@example.com", Role.ADMIN);

		Optional<AuthenticatedUser> parsed = jwtService.parseAccessToken(issued.token());

		assertThat(parsed).contains(new AuthenticatedUser(userId, "ada@example.com", Role.ADMIN));
		assertThat(issued.expiresAt()).isEqualTo(NOW.plus(Duration.ofHours(2)));
	}

	@Test
	void rejectsATamperedToken() {
		JwtService.IssuedAccessToken issued = jwtService.issueAccessToken(
				UUID.randomUUID(), "ada@example.com", Role.USER);
		String tampered = issued.token().substring(0, issued.token().length() - 2) + "ab";

		assertThat(jwtService.parseAccessToken(tampered)).isEmpty();
	}

	@Test
	void rejectsATokenSignedWithAnotherSecret() {
		JwtService otherIssuer = new JwtService(
				new JwtProperties(SECRET + "-different", "seatlock-test", Duration.ofHours(2)),
				Clock.fixed(NOW, ZoneOffset.UTC));
		String token = otherIssuer.issueAccessToken(UUID.randomUUID(), "ada@example.com", Role.USER).token();

		assertThat(jwtService.parseAccessToken(token)).isEmpty();
	}

	@Test
	void rejectsAnExpiredToken() {
		JwtService expiredIssuer = new JwtService(
				new JwtProperties(SECRET, "seatlock-test", Duration.ofMinutes(1)),
				Clock.fixed(NOW.minus(Duration.ofHours(1)), ZoneOffset.UTC));
		String token = expiredIssuer.issueAccessToken(UUID.randomUUID(), "ada@example.com", Role.USER).token();

		assertThat(jwtService.parseAccessToken(token)).isEmpty();
	}

	@Test
	void requiresASecretWithAtLeast32Bytes() {
		assertThatThrownBy(() -> new JwtProperties("too-short", "seatlock-test", Duration.ofHours(2)))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("32 bytes");
	}
}
