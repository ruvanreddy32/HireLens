import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 5 },   // Ramp-up
    { duration: '15s', target: 20 }, // Sustained load of 20 concurrent evaluations
    { duration: '5s', target: 0 },   // Ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // < 1% error rate
    // ARCHITECTURE.md target latency budget: Target P50 < 150ms, Target P95 < 350ms
    http_req_duration: ['p(95)<350'],
  },
};

const ML_URL = __ENV.ML_URL || 'http://127.0.0.1:8000';

const samplePayload = JSON.stringify({
  candidate_data: {
    skills: ['Go', 'Distributed Systems', 'Kafka', 'PostgreSQL', 'Docker', 'Kubernetes', 'gRPC', 'Redis'],
    total_experience_months: 60,
    experience_entries: [
      {
        company: 'Razorpay',
        title: 'Senior Software Engineer',
        start_date: '2021-01-01',
        end_date: '2024-06-01',
        duration_months: 41,
      },
      {
        company: 'Juspay',
        title: 'Backend Engineer',
        start_date: '2019-06-01',
        end_date: '2021-01-01',
        duration_months: 19,
      },
    ],
    projects: [
      {
        name: 'Raft Consensus Engine',
        tech_stack: ['Go', 'Distributed Systems'],
        description: 'Distributed consensus engine in Go with 680 GitHub stars',
      },
    ],
    achievements_raw: 'ETHIndia 2023 Finalist',
  },
  jd_profile: {
    title: 'Senior Backend Engineer (Go & Distributed Systems)',
    required_skills: ['Go', 'Distributed Systems', 'Kafka', 'PostgreSQL', 'Docker', 'Kubernetes'],
    preferred_skills: ['gRPC', 'Redis', 'AWS'],
    target_yoe: 4.0,
    target_seniority: 'senior',
    role_preset: 'balanced',
  },
});

export default function () {
  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  const res = http.post(`${ML_URL}/api/v1/score`, samplePayload, params);

  check(res, {
    'ML score status is 200': (r) => r.status === 200,
    '4-pillar score present in response': (r) => {
      try {
        const body = JSON.parse(r.body);
        return (
          body &&
          body.match_score !== undefined &&
          body.pillar_scores !== undefined &&
          body.pillar_scores.skills !== undefined
        );
      } catch {
        return false;
      }
    },
  });

  sleep(0.1);
}
