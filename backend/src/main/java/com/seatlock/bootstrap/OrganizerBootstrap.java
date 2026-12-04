package com.seatlock.bootstrap;

import java.util.Locale;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.seatlock.user.Role;
import com.seatlock.user.User;
import com.seatlock.user.UserRepository;

/**
 * Promotes an existing registered account to ORGANIZER, or creates an organizer
 * when an explicit bootstrap password is supplied. This replaces the unusable
 * seeded organizer without giving public registration a way to assign roles.
 */
@Component
public class OrganizerBootstrap implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(OrganizerBootstrap.class);
	private static final Pattern PASSWORD_PATTERN = Pattern.compile("^(?=.*[A-Za-z])(?=.*\\d).+$");

	private final OrganizerBootstrapProperties properties;
	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;

	public OrganizerBootstrap(OrganizerBootstrapProperties properties, UserRepository userRepository,
			PasswordEncoder passwordEncoder) {
		this.properties = properties;
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		if (!properties.enabled()) {
			return;
		}

		String email = normalizeEmail(properties.email());
		if (!StringUtils.hasText(email)) {
			log.warn("Organizer bootstrap is enabled but BOOTSTRAP_ORGANIZER_EMAIL is empty; skipping.");
			return;
		}

		User existing = userRepository.findByEmailIgnoreCase(email).orElse(null);
		if (existing != null) {
			if (existing.getRole() == Role.USER) {
				existing.setRole(Role.ORGANIZER);
				userRepository.save(existing);
				log.info("Promoted existing account {} to ORGANIZER. Remove the bootstrap environment variables and restart.",
						email);
			}
			else {
				log.info("Account {} already has role {}; organizer bootstrap made no change.", email, existing.getRole());
			}
			return;
		}

		String password = properties.password();
		if (!StringUtils.hasText(password)) {
			log.warn("No account exists for {} and BOOTSTRAP_ORGANIZER_PASSWORD is empty. Register the account first, "
					+ "then restart with bootstrap enabled.", email);
			return;
		}
		validatePassword(password);

		String name = StringUtils.hasText(properties.name()) ? properties.name().trim() : "SeatLock Organizer";
		User organizer = new User(name, email, passwordEncoder.encode(password), Role.ORGANIZER);
		userRepository.saveAndFlush(organizer);
		log.info("Created ORGANIZER account {}. Remove BOOTSTRAP_ORGANIZER_PASSWORD and disable the bootstrap, "
				+ "then restart.", email);
	}

	private String normalizeEmail(String email) {
		return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
	}

	private void validatePassword(String password) {
		if (password.length() < 8 || password.length() > 72 || !PASSWORD_PATTERN.matcher(password).matches()) {
			throw new IllegalStateException(
					"BOOTSTRAP_ORGANIZER_PASSWORD must be 8-72 characters and contain at least one letter and one number.");
		}
	}
}
