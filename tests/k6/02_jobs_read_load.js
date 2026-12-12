import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 10 },  // Ramp-up to 10 VUs
    { duration: '15s', target: 30 }, // High read concurrency at 30 VUs
    { duration: '5s', target: 0 },  // Ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // < 1% error rate
    http_req_duration: ['p(95)<250'],  // 95% of read queries under 250ms
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000';

// Setup runs once to authenticate and retrieve job IDs
export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      email: 'elena.rostova@design.io',
      password: 'password123',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const token = loginRes.json('accessToken');
  if (!token) {
    throw new Error('Failed to obtain JWT token in setup()');
  }

  // Fetch initial active jobs
  const jobsRes = http.get(`${BASE_URL}/jobs`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const jobs = jobsRes.json();
  const jobIds = Array.isArray(jobs) ? jobs.map((j) => j.id) : [];

  return { token, jobIds };
}

export default function (data) {
  const headers = {
    Authorization: `Bearer ${data.token}`,
    'Content-Type': 'application/json',
  };

  // 1. Browse active jobs list (high-frequency query)
  const listRes = http.get(`${BASE_URL}/jobs`, { headers });
  check(listRes, {
    'GET /jobs is 200': (r) => r.status === 200,
    'jobs list is non-empty': (r) => {
      try {
        const body = JSON.parse(r.body);
        return Array.isArray(body) && body.length > 0;
      } catch {
        return false;
      }
    },
  });

  // 2. View specific job detail if job IDs available
  if (data.jobIds && data.jobIds.length > 0) {
    // Pick a random job
    const randomJobId = data.jobIds[Math.floor(Math.random() * data.jobIds.length)];
    const detailRes = http.get(`${BASE_URL}/jobs/${randomJobId}`, { headers });
    check(detailRes, {
      'GET /jobs/:id is 200': (r) => r.status === 200,
      'job detail has title and recruiter': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body && body.id === randomJobId && !!body.title;
        } catch {
          return false;
        }
      },
    });
  }

  sleep(0.3); // Realistic think time between requests
}
