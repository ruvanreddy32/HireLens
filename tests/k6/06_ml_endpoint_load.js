import http from 'k6/http';
import { check } from 'k6';

const profiles = {
  burst: {
    requests: 100,
    scenario: {
      executor: 'per-vu-iterations',
      vus: 100,
      iterations: 1,
      maxDuration: '2m',
    },
  },
  minute: {
    requests: 1000,
    scenario: {
      executor: 'constant-arrival-rate',
      rate: 1000,
      timeUnit: '1m',
      // Stop between the 1,000th arrival at 59.94s and the next at 60s.
      duration: '59970ms',
      preAllocatedVUs: 200,
      maxVUs: 1000,
    },
  },
};

const profileName = __ENV.PROFILE || 'burst';
if (profileName !== 'burst' && profileName !== 'minute') {
  throw new Error('PROFILE must be burst or minute');
}
const profile = profiles[profileName];

const endpoint = __ENV.ENDPOINT || 'parse-and-score';
if (!['parse-resume', 'score', 'parse-and-score'].includes(endpoint)) {
  throw new Error('ENDPOINT must be parse-resume, score, or parse-and-score');
}

const uploadsPdf = endpoint !== 'score';
if (uploadsPdf && !__ENV.RESUME_PATH) {
  throw new Error('Set RESUME_PATH to a test résumé PDF for upload endpoints');
}

const jobProfile = {
  title: 'Backend Engineer',
  required_skills: ['Python', 'PostgreSQL', 'FastAPI'],
  target_yoe: 2,
};

// k6 reads upload data in the init context so file I/O stays outside the request loop.
const pdf = uploadsPdf ? open(__ENV.RESUME_PATH, 'b') : null;
const url = `${(__ENV.ML_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')}/api/v1/${endpoint}`;
const params = {
  redirects: 0,
  timeout: '2m',
  responseCallback: http.expectedStatuses(200),
};

export const options = {
  scenarios: {
    [profileName]: { ...profile.scenario, gracefulStop: '2m' },
  },
  summaryTrendStats: ['med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
  thresholds: {
    checks: ['rate==1'],
    dropped_iterations: ['count==0'],
    iterations: [`count==${profile.requests}`],
    http_reqs: [`count==${profile.requests}`],
  },
};

function validResponse(response) {
  if (response.status !== 200) {
    return false;
  }

  try {
    const body = response.json();
    switch (endpoint) {
      case 'parse-resume':
        return body.status === 'success' && Boolean(body.section_status);
      case 'score':
        return typeof body.match_score === 'number' && Boolean(body.pillar_scores);
      case 'parse-and-score':
        return body.parsed_resume?.status === 'success' &&
          typeof body.evaluation?.match_score === 'number' &&
          Boolean(body.evaluation?.pillar_scores);
    }
  } catch {
    return false;
  }
}

export default function () {
  let response;
  if (uploadsPdf) {
    const form = { file: http.file(pdf, 'resume.pdf', 'application/pdf') };
    if (endpoint === 'parse-and-score') {
      form.jd_profile = JSON.stringify(jobProfile);
    }
    response = http.post(url, form, params);
  } else {
    const body = JSON.stringify({
      candidate_data: {
        skills: jobProfile.required_skills,
        total_experience_months: 36,
      },
      jd_profile: jobProfile,
    });
    response = http.post(url, body, {
      ...params,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  check(response, { [`${endpoint}: HTTP 200 and valid response`]: validResponse });
}
