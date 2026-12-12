import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 5 },   // Ramp-up
    { duration: '15s', target: 20 }, // 20 concurrent recruiters evaluating applicants
    { duration: '5s', target: 0 },   // Ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // < 1% error rate
    http_req_duration: ['p(95)<300'],  // 95% of requests under 300ms
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000';

export function setup() {
  // 1. Recruiter login
  const recLogin = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      email: 'alex.morgan@acmecorp.com',
      password: 'password123',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const recruiterToken = recLogin.json('accessToken');

  // 2. Admin login for DLQ inspection
  const adminLogin = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      email: 'admin@gmail.com',
      password: 'admin123',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const adminToken = adminLogin.json('accessToken');

  // Fetch recruiter jobs to extract IDs
  const jobsRes = http.get(`${BASE_URL}/jobs/recruiter/jobs`, {
    headers: { Authorization: `Bearer ${recruiterToken}` },
  });

  const jobs = jobsRes.json();
  const jobIds = Array.isArray(jobs) ? jobs.map((j) => j.id) : [];

  return { recruiterToken, adminToken, jobIds };
}

export default function (data) {
  const recHeaders = {
    Authorization: `Bearer ${data.recruiterToken}`,
    'Content-Type': 'application/json',
  };

  const adminHeaders = {
    Authorization: `Bearer ${data.adminToken}`,
    'Content-Type': 'application/json',
  };

  // 1. Recruiter gets their job listings
  const jobsRes = http.get(`${BASE_URL}/jobs/recruiter/jobs`, { headers: recHeaders });
  check(jobsRes, {
    'GET /jobs/recruiter/jobs is 200': (r) => r.status === 200,
  });

  // 2. Recruiter inspects candidate ranking for a job
  if (data.jobIds && data.jobIds.length > 0) {
    const jobId = data.jobIds[Math.floor(Math.random() * data.jobIds.length)];
    const appsRes = http.get(`${BASE_URL}/jobs/${jobId}/applications`, { headers: recHeaders });
    check(appsRes, {
      'GET /jobs/:jobId/applications is 200': (r) => r.status === 200,
      'applications payload has candidate records': (r) => {
        try {
          const body = JSON.parse(r.body);
          return Array.isArray(body);
        } catch {
          return false;
        }
      },
    });
  }

  // 3. Admin checks DLQ queue health
  const dlqRes = http.get(`${BASE_URL}/admin/dlq/stats`, { headers: adminHeaders });
  check(dlqRes, {
    'GET /admin/dlq/stats is 200': (r) => r.status === 200,
    'DLQ stats returns queueName': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body && body.queueName === 'resume-processing-dlq';
      } catch {
        return false;
      }
    },
  });

  sleep(0.4);
}
