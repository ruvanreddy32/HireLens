import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 5 },   // Ramp-up to 5 users
    { duration: '10s', target: 15 },  // Stress at 15 concurrent logins
    { duration: '5s', target: 0 },   // Ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // <1% errors
    http_req_duration: ['p(95)<600'],  // 95% of logins under 600ms (accounting for bcrypt work factor 12)
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000';

export default function () {
  const payload = JSON.stringify({
    email: 'alex.morgan@acmecorp.com',
    password: 'password123',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  const res = http.post(`${BASE_URL}/auth/login`, payload, params);

  check(res, {
    'login status is 200 or 201': (r) => r.status === 200 || r.status === 201,
    'access token received': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body && body.accessToken !== undefined;
      } catch {
        return false;
      }
    },
  });

  sleep(0.5);
}
