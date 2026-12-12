import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 10 },  // Warmup to 10 VUs
    { duration: '20s', target: 35 }, // Peak concurrent load at 35 VUs
    { duration: '5s', target: 0 },   // Graceful cooldown
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // Total system error rate < 1%
    http_req_duration: ['p(95)<400'],  // 95% of requests under 400ms across all endpoints
  },
};

const BACKEND_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000';
const ML_URL = __ENV.ML_URL || 'http://127.0.0.1:8000';

export function setup() {
  // 1. Authenticate Job Seeker
  const seekerLogin = http.post(
    `${BACKEND_URL}/auth/login`,
    JSON.stringify({ email: 'elena.rostova@design.io', password: 'password123' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  const seekerToken = seekerLogin.json('accessToken');

  // 2. Authenticate Recruiter
  const recruiterLogin = http.post(
    `${BACKEND_URL}/auth/login`,
    JSON.stringify({ email: 'alex.morgan@acmecorp.com', password: 'password123' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  const recruiterToken = recruiterLogin.json('accessToken');

  // 3. Authenticate Admin
  const adminLogin = http.post(
    `${BACKEND_URL}/auth/login`,
    JSON.stringify({ email: 'admin@gmail.com', password: 'admin123' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  const adminToken = adminLogin.json('accessToken');

  // 4. Fetch available jobs
  const jobsRes = http.get(`${BACKEND_URL}/jobs`, {
    headers: { Authorization: `Bearer ${seekerToken}` },
  });
  const jobs = jobsRes.json();
  const jobIds = Array.isArray(jobs) ? jobs.map((j) => j.id) : [];

  return { seekerToken, recruiterToken, adminToken, jobIds };
}

export default function (data) {
  const rand = Math.random();

  // 60% of traffic: Job Seekers browsing jobs
  if (rand < 0.6) {
    const headers = { Authorization: `Bearer ${data.seekerToken}` };
    const res = http.get(`${BACKEND_URL}/jobs`, { headers });
    check(res, { 'Seeker: GET /jobs 200': (r) => r.status === 200 });

    if (data.jobIds && data.jobIds.length > 0) {
      const jobId = data.jobIds[Math.floor(Math.random() * data.jobIds.length)];
      const detailRes = http.get(`${BACKEND_URL}/jobs/${jobId}`, { headers });
      check(detailRes, { 'Seeker: GET /jobs/:id 200': (r) => r.status === 200 });
    }
  }
  // 25% of traffic: Recruiters reviewing pipeline & applications
  else if (rand < 0.85) {
    const headers = { Authorization: `Bearer ${data.recruiterToken}` };
    const res = http.get(`${BACKEND_URL}/jobs/recruiter/jobs`, { headers });
    check(res, { 'Recruiter: GET /jobs/recruiter/jobs 200': (r) => r.status === 200 });

    if (data.jobIds && data.jobIds.length > 0) {
      const jobId = data.jobIds[Math.floor(Math.random() * data.jobIds.length)];
      const appsRes = http.get(`${BACKEND_URL}/jobs/${jobId}/applications`, { headers });
      check(appsRes, { 'Recruiter: GET /jobs/:id/applications 200': (r) => r.status === 200 });
    }
  }
  // 10% of traffic: Direct ML 4-pillar candidate scoring calls
  else if (rand < 0.95) {
    const payload = JSON.stringify({
      candidate_data: {
        skills: ['Go', 'Kafka', 'PostgreSQL', 'Docker'],
        total_experience_months: 66,
      },
      jd_profile: {
        title: 'Backend Engineer',
        required_skills: ['Go', 'Kafka'],
        target_yoe: 4.0,
      },
    });
    const res = http.post(`${ML_URL}/api/v1/score`, payload, {
      headers: { 'Content-Type': 'application/json' },
    });
    check(res, { 'ML: POST /api/v1/score 200': (r) => r.status === 200 });
  }
  // 5% of traffic: Admin DLQ queue inspection
  else {
    const headers = { Authorization: `Bearer ${data.adminToken}` };
    const res = http.get(`${BACKEND_URL}/admin/dlq/stats`, { headers });
    check(res, { 'Admin: GET /admin/dlq/stats 200': (r) => r.status === 200 });
  }

  sleep(0.3);
}
