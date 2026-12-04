package com.seatlock.bootstrap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.ApplicationArguments;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.seatlock.user.Role;
import com.seatlock.user.User;
import com.seatlock.user.UserRepository;

@ExtendWith(MockitoExtension.class)
class OrganizerBootstrapTest {

	@Mock
	private UserRepository userRepository;

	@Mock
	private PasswordEncoder passwordEncoder;

	@Test
	void doesNothingWhenDisabled() {
		OrganizerBootstrap bootstrap = bootstrap(false, "organizer@example.com", "Organizer", "Seatlock123");

		bootstrap.run(mock(ApplicationArguments.class));

		verifyNoInteractions(userRepository, passwordEncoder);
	}

	@Test
	void promotesAnExistingUserWithoutTouchingThePassword() {
		User user = new User("Test User", "organizer@example.com", "existing-hash", Role.USER);
		when(userRepository.findByEmailIgnoreCase("organizer@example.com")).thenReturn(Optional.of(user));

		bootstrap(true, " Organizer@Example.com ", "Organizer", null).run(mock(ApplicationArguments.class));

		assertThat(user.getRole()).isEqualTo(Role.ORGANIZER);
		verify(userRepository).save(user);
		verifyNoInteractions(passwordEncoder);
	}

	@Test
	void createsAMissingOrganizerWithTheConfiguredPasswordEncoder() {
		when(userRepository.findByEmailIgnoreCase("organizer@example.com")).thenReturn(Optional.empty());
		when(passwordEncoder.encode("Seatlock123")).thenReturn("encoded-hash");

		bootstrap(true, "organizer@example.com", " SeatLock Organizer ", "Seatlock123")
				.run(mock(ApplicationArguments.class));

		ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
		verify(userRepository).saveAndFlush(captor.capture());
		User saved = captor.getValue();
		assertThat(saved.getRole()).isEqualTo(Role.ORGANIZER);
		assertThat(saved.getEmail()).isEqualTo("organizer@example.com");
		assertThat(saved.getName()).isEqualTo("SeatLock Organizer");
		assertThat(saved.getPasswordHash()).isEqualTo("encoded-hash");
	}

	@Test
	void doesNotModifyAnExistingOrganizerOrAdmin() {
		User admin = new User("Admin", "admin@example.com", "hash", Role.ADMIN);
		when(userRepository.findByEmailIgnoreCase("admin@example.com")).thenReturn(Optional.of(admin));

		bootstrap(true, "admin@example.com", "Admin", null).run(mock(ApplicationArguments.class));

		assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
		verify(userRepository, never()).save(any());
		verifyNoInteractions(passwordEncoder);
	}

	@Test
	void skipsCreationWhenNoPasswordIsProvided() {
		when(userRepository.findByEmailIgnoreCase("organizer@example.com")).thenReturn(Optional.empty());

		bootstrap(true, "organizer@example.com", "Organizer", null).run(mock(ApplicationArguments.class));

		verify(userRepository, never()).saveAndFlush(any());
		verifyNoInteractions(passwordEncoder);
	}

	@Test
	void rejectsAWeakBootstrapPasswordBeforeCreatingTheAccount() {
		when(userRepository.findByEmailIgnoreCase("organizer@example.com")).thenReturn(Optional.empty());

		OrganizerBootstrap bootstrap = bootstrap(true, "organizer@example.com", "Organizer", "short");

		assertThatThrownBy(() -> bootstrap.run(mock(ApplicationArguments.class)))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("8-72 characters");

		verify(userRepository, never()).saveAndFlush(any());
		verifyNoInteractions(passwordEncoder);
	}

	private OrganizerBootstrap bootstrap(boolean enabled, String email, String name, String password) {
		return new OrganizerBootstrap(
				new OrganizerBootstrapProperties(enabled, email, name, password),
				userRepository,
				passwordEncoder);
	}
}
