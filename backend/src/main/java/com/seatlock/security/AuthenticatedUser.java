package com.seatlock.security;

import java.util.UUID;

import com.seatlock.user.Role;

/**
 * The principal stored in the SecurityContext for bearer-authenticated
 * requests. It contains only the claims needed by controllers.
 */
public record AuthenticatedUser(UUID id, String email, Role role) {
}
