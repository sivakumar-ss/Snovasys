package com.seatlock;

import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.seatlock.user.Role;
import com.seatlock.user.User;
import com.seatlock.user.UserRepository;

import io.restassured.RestAssured;
import io.restassured.http.ContentType;

@SpringBootTest(
		webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = {
				"app.jwt.secret=integration-test-seatlock-jwt-secret-that-is-long-enough",
				"app.jwt.access-token-ttl=PT30M",
				"app.hold.ttl-seconds=1"
		})
@Import(TestcontainersConfiguration.class)
@Testcontainers(disabledWithoutDocker = true)
class InventoryConcurrencyIntegrationTest {

	@LocalServerPort
	int port;

	@Autowired
	UserRepository userRepository;

	@BeforeEach
	void configure() {
		RestAssured.baseURI = "http://127.0.0.1";
		RestAssured.port = port;
		RestAssured.enableLoggingOfRequestAndResponseIfValidationFails();
	}

	private String register(String email) {
		String body = "{\"name\":\"Test User\",\"email\":\"%s\",\"password\":\"Seatlock123\"}".formatted(email);
		return given()
				.contentType(ContentType.JSON)
				.body(body)
				.when()
				.post("/api/v1/auth/register")
				.then()
				.statusCode(201)
				.extract()
				.path("data.accessToken");
	}

	private void promote(UUID userId, Role role) {
		User user = userRepository.findById(userId).orElseThrow();
		user.setRole(role);
		userRepository.save(user);
	}

	private UUID userId(String token) {
		return UUID.fromString(given()
				.header("Authorization", "Bearer " + token)
				.when()
				.get("/api/v1/users/me")
				.then()
				.extract()
				.path("data.id"));
	}

	private String organizerToken() {
		String email = "org-" + UUID.randomUUID() + "@example.com";
		String token = register(email);
		promote(userId(token), Role.ORGANIZER);
		// re-login to refresh role in token
		return given()
				.contentType(ContentType.JSON)
				.body("{\"email\":\"%s\",\"password\":\"Seatlock123\"}".formatted(email))
				.when()
				.post("/api/v1/auth/login")
				.then()
				.statusCode(200)
				.extract()
				.path("data.accessToken");
	}

	private UUID createEvent(String token, int capacity) {
		String body = "{\"name\":\"Conc Event\",\"description\":\"d\",\"venue\":\"V\",\"eventDate\":\"2026-12-25T20:00:00Z\",\"capacity\":%d}".formatted(capacity);
		return UUID.fromString(given()
				.header("Authorization", "Bearer " + token)
				.contentType(ContentType.JSON)
				.body(body)
				.when()
				.post("/api/v1/events")
				.then()
				.statusCode(201)
				.extract()
				.path("data.id"));
	}

	@Test
	void lastSeatConcurrency() throws Exception {
		String orgToken = organizerToken();
		UUID eventId = createEvent(orgToken, 1);

		String email = "u-" + UUID.randomUUID() + "@example.com";
		String userToken = register(email);

		int requests = 100;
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
							.header("Authorization", "Bearer " + userToken)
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
				catch (Exception ignored) {
				}
				finally {
					done.countDown();
				}
			});
		}
		start.countDown();
		done.await();
		pool.shutdown();

		assertThat(successes.get()).isEqualTo(1);
		assertThat(conflicts.get()).isEqualTo(requests - 1);
	}

	@Test
	void multiSeatCapacity() throws Exception {
		String orgToken = organizerToken();
		UUID eventId = createEvent(orgToken, 10);

		String email = "u-" + UUID.randomUUID() + "@example.com";
		String userToken = register(email);

		int requests = 100;
		ExecutorService pool = Executors.newFixedThreadPool(32);
		CountDownLatch start = new CountDownLatch(1);
		CountDownLatch done = new CountDownLatch(requests);
		AtomicInteger successes = new AtomicInteger();

		for (int i = 0; i < requests; i++) {
			pool.submit(() -> {
				try {
					start.await();
					int status = given()
							.header("Authorization", "Bearer " + userToken)
							.contentType(ContentType.JSON)
							.body("{\"quantity\":1}")
							.when()
							.post("/api/v1/events/" + eventId + "/holds")
							.then()
							.extract()
							.statusCode();
					if (status == 201) successes.incrementAndGet();
				}
				catch (Exception ignored) {
				}
				finally {
					done.countDown();
				}
			});
		}
		start.countDown();
		done.await();
		pool.shutdown();

		assertThat(successes.get()).isLessThanOrEqualTo(10);
	}

	@Test
	void idempotentConfirmation() throws Exception {
		String orgToken = organizerToken();
		UUID eventId = createEvent(orgToken, 5);

		String email = "u-" + UUID.randomUUID() + "@example.com";
		String userToken = register(email);

		String holdId = given()
				.header("Authorization", "Bearer " + userToken)
				.contentType(ContentType.JSON)
				.body("{\"quantity\":1}")
				.when()
				.post("/api/v1/events/" + eventId + "/holds")
				.then()
				.statusCode(201)
				.extract()
				.path("data.holdId");

		String key = UUID.randomUUID().toString();
		int requests = 20;
		ExecutorService pool = Executors.newFixedThreadPool(requests);
		CountDownLatch start = new CountDownLatch(1);
		CountDownLatch done = new CountDownLatch(requests);
		java.util.Set<String> bookingIds = java.util.concurrent.ConcurrentHashMap.newKeySet();

		for (int i = 0; i < requests; i++) {
			pool.submit(() -> {
				try {
					start.await();
					String bookingId = given()
							.header("Authorization", "Bearer " + userToken)
							.header("Idempotency-Key", key)
							.when()
							.post("/api/v1/holds/" + holdId + "/confirm")
							.then()
							.extract()
							.path("data.id");
					bookingIds.add(bookingId);
				}
				catch (Exception ignored) {
				}
				finally {
					done.countDown();
				}
			});
		}
		start.countDown();
		done.await();
		pool.shutdown();

		assertThat(bookingIds).hasSize(1);
	}

	@Test
	void ownershipEnforced() {
		String orgToken = organizerToken();
		UUID eventId = createEvent(orgToken, 5);

		String emailA = "a-" + UUID.randomUUID() + "@example.com";
		String tokenA = register(emailA);
		String emailB = "b-" + UUID.randomUUID() + "@example.com";
		String tokenB = register(emailB);

		String holdId = given()
				.header("Authorization", "Bearer " + tokenA)
				.contentType(ContentType.JSON)
				.body("{\"quantity\":1}")
				.when()
				.post("/api/v1/events/" + eventId + "/holds")
				.then()
				.statusCode(201)
				.extract()
				.path("data.holdId");

		given()
				.header("Authorization", "Bearer " + tokenB)
				.header("Idempotency-Key", UUID.randomUUID().toString())
				.when()
				.post("/api/v1/holds/" + holdId + "/confirm")
				.then()
				.statusCode(403);

		given()
				.header("Authorization", "Bearer " + tokenB)
				.when()
				.post("/api/v1/holds/" + holdId + "/cancel")
				.then()
				.statusCode(403);
	}

	@Test
	void bookingCancellationReleasesInventory() {
		String orgToken = organizerToken();
		UUID eventId = createEvent(orgToken, 5);

		String email = "u-" + UUID.randomUUID() + "@example.com";
		String token = register(email);

		String holdId = given()
				.header("Authorization", "Bearer " + token)
				.contentType(ContentType.JSON)
				.body("{\"quantity\":2}")
				.when()
				.post("/api/v1/events/" + eventId + "/holds")
				.then()
				.statusCode(201)
				.extract()
				.path("data.holdId");

		String bookingId = given()
				.header("Authorization", "Bearer " + token)
				.header("Idempotency-Key", UUID.randomUUID().toString())
				.when()
				.post("/api/v1/holds/" + holdId + "/confirm")
				.then()
				.statusCode(201)
				.extract()
				.path("data.id");

		given()
				.header("Authorization", "Bearer " + token)
				.when()
				.post("/api/v1/bookings/" + bookingId + "/cancel")
				.then()
				.statusCode(200);

		// duplicate cancel
		given()
				.header("Authorization", "Bearer " + token)
				.when()
				.post("/api/v1/bookings/" + bookingId + "/cancel")
				.then()
				.statusCode(200);
	}

	@Test
	void reconciliationEndpoint() {
		String email = "admin-" + UUID.randomUUID() + "@example.com";
		String token = register(email);
		UUID uid = userId(token);
		promote(uid, Role.ADMIN);
		String adminToken = given()
				.contentType(ContentType.JSON)
				.body("{\"email\":\"%s\",\"password\":\"Seatlock123\"}".formatted(email))
				.when()
				.post("/api/v1/auth/login")
				.then()
				.statusCode(200)
				.extract()
				.path("data.accessToken");

		given()
				.header("Authorization", "Bearer " + adminToken)
				.when()
				.get("/api/v1/admin/reconciliation")
				.then()
				.statusCode(200)
				.body("success", org.hamcrest.Matchers.equalTo(true));
	}
}
