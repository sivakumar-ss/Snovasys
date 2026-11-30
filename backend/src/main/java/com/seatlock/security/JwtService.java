package com.seatlock.security;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;

import javax.crypto.SecretKey;

import org.springframework.stereotype.Service;

import com.seatlock.config.JwtProperties;
import com.seatlock.user.Role;
import com.seatlock.user.User;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

	private final JwtProperties properties;
	private final SecretKey signingKey;
	private final Clock clock;

	public JwtService(JwtProperties properties, Clock clock) {
		this.properties = properties;
		this.clock = clock;
		this.signingKey = Keys.hmacShaKeyFor(properties.secret().getBytes(StandardCharsets.UTF_8));
	}

	public IssuedAccessToken issueAccessToken(User user) {
		return issueAccessToken(user.getId(), user.getEmail(), user.getRole());
	}

	public IssuedAccessToken issueAccessToken(UUID userId, String email, Role role) {
		Instant issuedAt = clock.instant();
		Instant expiresAt = issuedAt.plus(properties.accessTokenTtl());

		String token = Jwts.builder()
				.subject(userId.toString())
				.issuer(properties.issuer())
				.issuedAt(Date.from(issuedAt))
				.expiration(Date.from(expiresAt))
				.id(UUID.randomUUID().toString())
				.claim("email", email)
				.claim("role", role.name())
				.signWith(signingKey)
				.compact();

		return new IssuedAccessToken(token, expiresAt);
	}

	public Optional<AuthenticatedUser> parseAccessToken(String token) {
		try {
			Claims claims = Jwts.parser()
					.requireIssuer(properties.issuer())
					.verifyWith(signingKey)
					.build()
					.parseSignedClaims(token)
					.getPayload();

			UUID userId = UUID.fromString(claims.getSubject());
			String email = claims.get("email", String.class);
			Role role = Role.valueOf(claims.get("role", String.class));

			if (email == null || email.isBlank()) {
				return Optional.empty();
			}
			return Optional.of(new AuthenticatedUser(userId, email, role));
		}
		catch (JwtException | IllegalArgumentException exception) {
			return Optional.empty();
		}
	}

	public record IssuedAccessToken(String token, Instant expiresAt) {
	}
}
