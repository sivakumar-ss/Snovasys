import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080/api/v1'

export const options = {
  vus: 5,
  duration: '20s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
    checks: ['rate>0.99'],
  },
}

export default function () {
  const list = http.get(`${BASE_URL}/events?size=6`, { tags: { name: 'GET /events' } })
  check(list, {
    'event list returns 200': (response) => response.status === 200,
    'event list is successful': (response) => response.json('success') === true,
    'event list has content': (response) => response.json('data.content').length > 0,
  })

  const events = list.json('data.content') || []
  if (events.length > 0) {
    const event = events[Math.floor(Math.random() * events.length)]
    const detail = http.get(`${BASE_URL}/events/${event.id}`, { tags: { name: 'GET /events/{id}' } })
    check(detail, {
      'event detail returns 200': (response) => response.status === 200,
      'event detail exposes capacity': (response) => response.json('data.capacity') > 0,
      'event detail exposes availability': (response) => response.json('data.availableQuantity') >= 0,
    })
  }

  const health = http.get(`${BASE_URL.replace(/\/api\/v1$/, '')}/actuator/health`, {
    tags: { name: 'GET /actuator/health' },
  })
  check(health, {
    'health endpoint is up': (response) => response.status === 200 && response.json('status') === 'UP',
  })

  sleep(0.5)
}
