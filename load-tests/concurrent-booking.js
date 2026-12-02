import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080/api/v1'

export const options = {
  scenarios: {
    bookingRush: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 50,
      maxVUs: 200,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.5'],
    http_req_duration: ['p(95)<2000'],
  },
}

export default function () {
  // Register + login to get a token (simplified: use a shared test user).
  const email = __ENV.TEST_EMAIL || 'loadtest@seatlock.test'
  const password = __ENV.TEST_PASSWORD || 'SeatLock123'

  const login = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } },
  )

  let token = login.status === 200 ? login.json('data.accessToken') : null

  if (!token) {
    // Create the shared load-test account, then log in again for a token.
    http.post(
      `${BASE_URL}/auth/register`,
      JSON.stringify({ name: 'Load Tester', email, password }),
      { headers: { 'Content-Type': 'application/json' } },
    )
    const retry = http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({ email, password }),
      { headers: { 'Content-Type': 'application/json' } },
    )
    token = retry.status === 200 ? retry.json('data.accessToken') : null
  }

  if (!token) {
    sleep(0.5)
    return
  }

  // Browse events and pick one.
  const events = http.get(`${BASE_URL}/events?size=5`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const list = events.json('data.content') || []
  if (list.length === 0) {
    sleep(0.5)
    return
  }
  const event = list[Math.floor(Math.random() * list.length)]

  // Create a hold.
  const hold = http.post(
    `${BASE_URL}/events/${event.id}/holds`,
    JSON.stringify({ quantity: 1 }),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    },
  )

  if (hold.status !== 201) {
    sleep(0.2)
    return
  }

  const holdId = hold.json('data.holdId')
  const key = `k6-${__VU}-${__ITER}-${Date.now()}`

  // Confirm booking with idempotency key.
  const booking = http.post(
    `${BASE_URL}/holds/${holdId}/confirm`,
    null,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': key,
      },
    },
  )

  check(booking, {
    'booking accepted or conflict': (r) => r.status === 201 || r.status === 409,
  })

  sleep(0.1)
}
