import { createBrowserRouter, Navigate } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import RoleGuard from './RoleGuard'
import RecruiterAuth from '../pages/auth/RecruiterAuth'
import JobSeekerAuth from '../pages/auth/JobSeekerAuth'
import LandingPage from '../pages/LandingPage'

// Implemented pages
import Dashboard from '../pages/jobseeker/Dashboard'
import ResumeAnalysis from '../pages/jobseeker/ResumeAnalysis'
import ResumeManager from '../pages/jobseeker/ResumeManager'
import JobBoard from '../pages/jobseeker/JobBoard'
import JobDetails from '../pages/jobseeker/JobDetails'
import ApplicationsPage from '../pages/jobseeker/ApplicationsPage'
import CandidateRanking from '../pages/recruiter/CandidateRanking'
import RecruiterDashboard from '../pages/recruiter/RecruiterDashboard'
import JobManagement from '../pages/recruiter/JobManagement'
import JobEditorPage from '../pages/recruiter/JobEditorPage'
import CandidateAnalysis from '../pages/recruiter/CandidateAnalysis'
import RecruiterAnalytics from '../pages/recruiter/RecruiterAnalytics'
import ProfilePage from '../pages/profile/ProfilePage'

export const router = createBrowserRouter([
  // Separate Auth routes
  { path: '/auth/recruiter', element: <RecruiterAuth /> },
  { path: '/auth/jobseeker', element: <JobSeekerAuth /> },

  // Landing Page
  { path: '/', element: <LandingPage /> },

  // Friendly redirects and aliases
  { path: '/auth/login', element: <Navigate to="/auth/jobseeker" replace /> },
  { path: '/auth/signup', element: <Navigate to="/auth/jobseeker?mode=signup" replace /> },
  { path: '/auth', element: <Navigate to="/auth/jobseeker" replace /> },

  // Shared authenticated routes (both Job Seeker and Recruiter)
  {
    element: <RoleGuard />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/profile', element: <ProfilePage /> },
        ],
      },
    ],
  },

  // Job Seeker routes
  {
    element: <RoleGuard requiredRole="job_seeker" />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/dashboard',              element: <Dashboard /> },
          { path: '/resume',                 element: <ResumeManager /> },
          { path: '/resume/:id/analysis',    element: <ResumeAnalysis /> },
          { path: '/jobs',                   element: <JobBoard /> },
          { path: '/jobs/:id',               element: <JobDetails /> },
          { path: '/matches',                element: <Navigate to="/jobs" replace /> },
          { path: '/applications',           element: <ApplicationsPage /> },
        ],
      },
    ],
  },

  // Recruiter routes
  {
    element: <RoleGuard requiredRole="recruiter" />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/recruiter/dashboard',             element: <RecruiterDashboard /> },
          { path: '/recruiter/jobs',                  element: <JobManagement /> },
          { path: '/recruiter/jobs/new',              element: <JobEditorPage /> },
          { path: '/recruiter/jobs/:id/edit',         element: <JobEditorPage /> },
          { path: '/recruiter/candidates',            element: <CandidateRanking /> },
          { path: '/recruiter/jobs/:id/candidates',   element: <CandidateRanking /> },
          { path: '/recruiter/candidates/:id',        element: <CandidateAnalysis /> },
          { path: '/recruiter/analytics',             element: <RecruiterAnalytics /> },
        ],
      },
    ],
  },

  // Catch-all
  { path: '*', element: <Navigate to="/" replace /> },
])
