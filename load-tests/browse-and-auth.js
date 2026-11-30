import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080/api/v1'

export const options = {
  scenarios: {
    browse: {
      executor: 'constant-arrival-rate',
      exec: 'browse',
      rate: 15,
      timeUnit: '1s',
      duration: '1m',
      preAllocatedVUs: 20,
      maxVUs: 60,
      tags: { scenario: 'browse' },
    },
    auth: {
      executor: 'per-vu-iterations',
      exec: 'auth',
      vus: 10,
      iterations: 3,
      maxDuration: '1m',
      tags: { scenario: 'auth' },
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{scenario:browse}': ['p(95)<500'],
    'http_req_duration{scenario:auth}': ['p(95)<1000'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

function getEventSlugs() {
  const response = http.get(`${BASE_URL}/events?size=6`, { tags: { name: 'GET /events', scenario: 'browse' } })
  check(response, {
    'browse: event list returns 200': (result) => result.status === 200,
    'browse: event list has content': (result) => (result.json('data.content') || []).length > 0,
  })
  return (response.json('data.content') || []).map((event) => event.slug)
}

export function browse() {
  const slugs = getEventSlugs()
  if (slugs.length === 0) {
    return
  }

  const slug = slugs[Math.floor(Math.random() * slugs.length)]
  const detail = http.get(`${BASE_URL}/events/${slug}`, {
    tags: { name: 'GET /events/{slug}', scenario: 'browse' },
  })

  check(detail, {
    'browse: event detail returns 200': (response) => response.status === 200,
    'browse: detail exposes capacity': (response) => response.json('data.capacity') > 0,
    'browse: availability is a non-negative number': (response) => response.json('data.availableQuantity') >= 0,
  })
}

export function auth() {
  const email = `loadtest+${Date.now()}-${__VU}-${__ITER}@seatlock.test`
  const password = 'SeatLock123'
  const headers = { 'Content-Type': 'application/json' }

  const register = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({ firstName: 'Load', lastName: `Tester${__VU}`, email, password }),
    { headers, tags: { name: 'POST /auth/register', scenario: 'auth' } },
  )
  check(register, {
    'auth: register returns 201': (response) => response.status === 201,
    'auth: register returns an access token': (response) => Boolean(response.json('data.accessToken')),
  })

  const login = http.post(`${BASE_URL}/auth/login`, JSON.stringify({ email, password }), {
    headers,
    tags: { name: 'POST /auth/login', scenario: 'auth' },
  })
  check(login, {
    'auth: login returns 200': (response) => response.status === 200,
    'auth: login returns an access token': (response) => Boolean(response.json('data.accessToken')),
  })

  const token = login.json('data.accessToken')
  if (!token) {
    return
  }

  const me = http.get(`${BASE_URL}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
    tags: { name: 'GET /users/me', scenario: 'auth' },
  })
  check(me, {
    'auth: profile returns 200': (response) => response.status === 200,
    'auth: profile matches the registered email': (response) => response.json('data.email') === email,
  })

  sleep(0.5)
}
