package com.seatlock.auth;

import java.util.Locale;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.seatlock.auth.dto.AuthResponse;
import com.seatlock.auth.dto.LoginRequest;
import com.seatlock.auth.dto.RegisterRequest;
import com.seatlock.exception.ConflictException;
import com.seatlock.exception.ErrorCode;
import com.seatlock.security.JwtService;
import com.seatlock.user.Role;
import com.seatlock.user.User;
import com.seatlock.user.UserRepository;

@Service
public class AuthService {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final AuthenticationManager authenticationManager;
	private final JwtService jwtService;

	public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
			AuthenticationManager authenticationManager, JwtService jwtService) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.authenticationManager = authenticationManager;
		this.jwtService = jwtService;
	}

	@Transactional
	public AuthResponse register(RegisterRequest request) {
		String email = normalizeEmail(request.email());
		if (userRepository.existsByEmailIgnoreCase(email)) {
			throw new ConflictException(ErrorCode.EMAIL_ALREADY_EXISTS,
					"An account with this email already exists.");
		}

		User user = new User(
				request.name().trim(),
				email,
				passwordEncoder.encode(request.password()),
				Role.USER);

		try {
			// saveAndFlush may return a different managed instance (for example when
			// Hibernate has to merge). Use the persisted entity so generated audit
			// fields such as createdAt are present in the response.
			User saved = userRepository.saveAndFlush(user);
			return newAuthResponse(saved);
		}
		catch (DataIntegrityViolationException exception) {
			throw new ConflictException(ErrorCode.EMAIL_ALREADY_EXISTS,
					"An account with this email already exists.");
		}
	}

	@Transactional(readOnly = true)
	public AuthResponse login(LoginRequest request) {
		String email = normalizeEmail(request.email());
		authenticationManager.authenticate(
				new UsernamePasswordAuthenticationToken(email, request.password()));

		User user = userRepository.findByEmailIgnoreCase(email)
				.orElseThrow(() -> new ConflictException(ErrorCode.UNAUTHORIZED, "Invalid email or password."));

		return newAuthResponse(user);
	}

	private AuthResponse newAuthResponse(User user) {
		return AuthResponse.of(jwtService.issueAccessToken(user), user);
	}

	private String normalizeEmail(String email) {
		return email.trim().toLowerCase(Locale.ROOT);
	}
}
