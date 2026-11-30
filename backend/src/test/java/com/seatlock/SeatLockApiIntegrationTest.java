package com.seatlock;

import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.not;

import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.testcontainers.junit.jupiter.Testcontainers;

import io.restassured.RestAssured;
import io.restassured.http.ContentType;

/**
 * End-to-end API coverage against a real PostgreSQL instance.
 *
 * <p>These tests are skipped automatically when Docker is unavailable so the
 * unit test suite still runs on bare machines. Start Docker and run
 * {@code ./mvnw test} to execute them.</p>
 */
@SpringBootTest(
		webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = {
				"app.jwt.secret=integration-test-seatlock-jwt-secret-that-is-long-enough",
				"app.jwt.access-token-ttl=PT30M"
		})
@Import(TestcontainersConfiguration.class)
@Testcontainers(disabledWithoutDocker = true)
class SeatLockApiIntegrationTest {

	@LocalServerPort
	int port;

	@BeforeEach
	void configureRestAssured() {
		RestAssured.baseURI = "http://127.0.0.1";
		RestAssured.port = port;
		RestAssured.enableLoggingOfRequestAndResponseIfValidationFails();
	}

	@Test
	void browsesEventsAndAvailabilityWithoutAuthentication() {
		given()
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/events?size=3")
				.then()
				.statusCode(200)
				.contentType(ContentType.JSON)
				.body("success", equalTo(true))
				.body("data.content.size()", equalTo(3))
				.body("data.totalElements", greaterThanOrEqualTo(6))
				.body("data.content[0].availableQuantity", greaterThan(0))
				.body("data.content[0].capacity", greaterThan(0));

		String id = given()
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/events?size=1")
				.then()
				.statusCode(200)
				.extract()
				.path("data.content[0].id");

		given()
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/events/{id}", id)
				.then()
				.statusCode(200)
				.body("data.id", equalTo(id))
				.body("data.capacity", greaterThan(0));

		given()
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/events/00000000-0000-0000-0000-000000000000")
				.then()
				.statusCode(404)
				.body("success", equalTo(false))
				.body("error.code", equalTo("NOT_FOUND"));
	}

	@Test
	void searchesEventsByName() {
		given()
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/events?q=comedy")
				.then()
				.statusCode(200)
				.body("data.content[0].name", equalTo("The Last Laugh Comedy Night"));
	}

	@Test
	void registersLogsInAndReadsTheCurrentProfile() {
		String email = "test-" + UUID.randomUUID() + "@example.com";
		String registerBody = """
				{"name":"Test User","email":"%s","password":"Seatlock123"}
				""".formatted(email);

		String token = given()
				.contentType(ContentType.JSON)
				.body(registerBody)
				.when()
				.post("/api/v1/auth/register")
				.then()
				.statusCode(201)
				.body("success", equalTo(true))
				.body("data.tokenType", equalTo("Bearer"))
				.body("data.user.email", equalTo(email))
				.extract()
				.path("data.accessToken");

		given()
				.header("Authorization", "Bearer " + token)
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/users/me")
				.then()
				.statusCode(200)
				.body("data.email", equalTo(email))
				.body("data.role", equalTo("USER"));

		String loginBody = """
				{"email":"%s","password":"Seatlock123"}
				""".formatted(email);

		given()
				.contentType(ContentType.JSON)
				.body(loginBody)
				.when()
				.post("/api/v1/auth/login")
				.then()
				.statusCode(200)
				.body("data.user.email", equalTo(email));

		given()
				.contentType(ContentType.JSON)
				.body(registerBody)
				.when()
				.post("/api/v1/auth/register")
				.then()
				.statusCode(409)
				.body("error.code", equalTo("EMAIL_ALREADY_EXISTS"));
	}

	@Test
	void rejectsInvalidCredentialsAndMissingTokensUsingTheStandardErrorShape() {
		given()
				.contentType(ContentType.JSON)
				.body("{\"email\":\"nobody@example.com\",\"password\":\"WrongPass123\"}")
				.when()
				.post("/api/v1/auth/login")
				.then()
				.statusCode(401)
				.body("success", equalTo(false))
				.body("error.code", equalTo("UNAUTHORIZED"))
				.body("error.path", equalTo("/api/v1/auth/login"));

		given()
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/users/me")
				.then()
				.statusCode(401)
				.contentType(ContentType.JSON)
				.body("error.code", equalTo("UNAUTHORIZED"));

		given()
				.header("Authorization", "Bearer not-a-real-token")
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/users/me")
				.then()
				.statusCode(401)
				.body("error.code", equalTo("UNAUTHORIZED"));
	}

	@Test
	void validatesRegistrationInput() {
		given()
				.contentType(ContentType.JSON)
				.body("{\"name\":\"\",\"email\":\"not-an-email\",\"password\":\"short\"}")
				.when()
				.post("/api/v1/auth/register")
				.then()
				.statusCode(400)
				.body("error.code", equalTo("VALIDATION_FAILED"))
				.body("error.details.size()", greaterThanOrEqualTo(2));
	}

	@Test
	void exposesCorsHeadersForTheConfiguredFrontend() {
		given()
				.header("Origin", "http://localhost:5173")
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/events?size=1")
				.then()
				.statusCode(200)
				.header("Access-Control-Allow-Origin", equalTo("http://localhost:5173"));
	}

	@Test
	void concurrentHoldsRespectCapacity() throws Exception {
		// Chef's Table has capacity 24. Fire 30 concurrent holds of 1 seat.
		String email = "concurrent-" + UUID.randomUUID() + "@example.com";
		String registerBody = "{\"name\":\"Concurrent User\",\"email\":\"%s\",\"password\":\"Seatlock123\"}".formatted(email);
		String token = given()
				.contentType(ContentType.JSON)
				.body(registerBody)
				.when()
				.post("/api/v1/auth/register")
				.then()
				.statusCode(201)
				.extract()
				.path("data.accessToken");

		// Find Chef's Table event id.
		String eventId = given()
				.header("Authorization", "Bearer " + token)
				.accept(ContentType.JSON)
				.when()
				.get("/api/v1/events?q=Chef")
				.then()
				.statusCode(200)
				.extract()
				.path("data.content[0].id");

		int requests = 30;
		int capacity = 24;
		ExecutorService pool = Executors.newFixedThreadPool(requests);
		CountDownLatch start = new CountDownLatch(1);
		CountDownLatch done = new CountDownLatch(requests);
		AtomicInteger successes = new AtomicInteger();
		AtomicInteger conflicts = new AtomicInteger();

		for (int i = 0; i < requests; i++) {
			pool.submit(() -> {
				try {
					start.await();
					int status = given()
							.header("Authorization", "Bearer " + token)
							.contentType(ContentType.JSON)
							.body("{\"quantity\":1}")
							.when()
							.post("/api/v1/events/" + eventId + "/holds")
							.then()
							.extract()
							.statusCode();
					if (status == 201) successes.incrementAndGet();
					else if (status == 409) conflicts.incrementAndGet();
				}
				catch (Exception exception) {
					// RestAssured throws on non-2xx by default; count via response not available.
				}
				finally {
					done.countDown();
				}
			});
		}
		start.countDown();
		done.await();
		pool.shutdown();

		assertThat(successes.get()).isEqualTo(capacity);
		assertThat(successes.get() + conflicts.get()).isEqualTo(requests);
	}
}
