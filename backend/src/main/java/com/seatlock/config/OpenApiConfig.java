package com.seatlock.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;

@Configuration
public class OpenApiConfig {

	public static final String BEARER_AUTH = "bearerAuth";

	@Bean
	OpenAPI seatLockOpenApi() {
		return new OpenAPI()
				.info(new Info()
						.title("SeatLock API")
						.description("""
								Smart event booking and concurrency-safe reservation system.

								Authentication, event discovery, live availability, holds and
								idempotent booking confirmation. Concurrency safety is enforced by
								PostgreSQL row locks.
								""")
						.version("1.0.0")
						.contact(new Contact().name("SeatLock Engineering").email("engineering@seatlock.dev"))
						.license(new License().name("MIT")))
				.addServersItem(new Server().url("http://localhost:8080").description("Local development"))
				.components(new Components()
						.addSecuritySchemes(BEARER_AUTH, new SecurityScheme()
								.name(BEARER_AUTH)
								.type(SecurityScheme.Type.HTTP)
								.scheme("bearer")
								.bearerFormat("JWT")
								.description("Paste the access token returned by /api/v1/auth/login.")));
	}
}
