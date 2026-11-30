package com.seatlock.auth.dto;

import java.time.Instant;

import com.seatlock.security.JwtService.IssuedAccessToken;
import com.seatlock.user.User;
import com.seatlock.user.UserResponse;

public record AuthResponse(
		String accessToken,
		String tokenType,
		Instant expiresAt,
		UserResponse user) {

	public static AuthResponse of(IssuedAccessToken accessToken, User user) {
		return new AuthResponse(accessToken.token(), "Bearer", accessToken.expiresAt(), UserResponse.from(user));
	}
}
