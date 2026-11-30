package com.seatlock.user;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatlock.common.api.ApiResponse;
import com.seatlock.config.OpenApiConfig;
import com.seatlock.security.AuthenticatedUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping({"/api/v1/users", "/api/users"})
@Tag(name = "Users", description = "Authenticated user profile")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class UserController {

	private final UserService userService;

	public UserController(UserService userService) {
		this.userService = userService;
	}

	@GetMapping("/me")
	@Operation(summary = "Get the current authenticated user")
	public ResponseEntity<ApiResponse<UserResponse>> me(@AuthenticationPrincipal AuthenticatedUser principal) {
		UserResponse profile = UserResponse.from(userService.getById(principal.id()));
		return ResponseEntity.ok(ApiResponse.ok(profile));
	}
}
