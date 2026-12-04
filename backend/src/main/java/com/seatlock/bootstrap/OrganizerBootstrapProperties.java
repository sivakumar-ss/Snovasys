package com.seatlock.bootstrap;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Optional one-time organizer provisioning driven by environment variables.
 *
 * <p>Disabled by default. The intended production flow is to register a normal
 * account, enable the bootstrap with {@code BOOTSTRAP_ORGANIZER_EMAIL}, restart,
 * then remove the bootstrap variables and restart again.</p>
 */
@ConfigurationProperties(prefix = "app.bootstrap.organizer")
public record OrganizerBootstrapProperties(
		boolean enabled,
		String email,
		String name,
		String password) {
}
