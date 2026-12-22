import { createApi } from '@reduxjs/toolkit/query/react'
import { api } from '../services/api'

// Keep the dashboard independent of the Jobs page's resume-matching request.
export const seekerApi = createApi({
  reducerPath: 'seekerApi',
  keepUnusedDataFor: 0,
  tagTypes: ['SavedJobs', 'ApplicationActivity'],
  baseQuery: async ({ method, args }) => {
    try {
      return { data: await api[method](args) }
    } catch (error) {
      return { error: { message: error.message || 'Request failed' } }
    }
  },
  endpoints: (build) => ({
    applications: build.query({ query: () => ({ method: 'getMyApplications' }) }),
    applicationActivity: build.query({
      query: () => ({ method: 'getApplicationActivity' }),
      providesTags: (_result, _error, userId) => [{ type: 'ApplicationActivity', id: userId }],
    }),
    setFollowUp: build.mutation({
      query: ({ applicationId, dueOn }) => ({ method: 'setFollowUp', args: { applicationId, dueOn } }),
      invalidatesTags: (_result, _error, { userId }) => [{ type: 'ApplicationActivity', id: userId }],
    }),
    resumes: build.query({ query: () => ({ method: 'getResumes' }) }),
    savedJobs: build.query({
      query: () => ({ method: 'getSavedJobs' }),
      providesTags: (_result, _error, userId) => [{ type: 'SavedJobs', id: userId }],
    }),
    setJobSaved: build.mutation({
      query: ({ jobId, saved }) => ({ method: 'setJobSaved', args: { jobId, saved } }),
      invalidatesTags: (_result, _error, { userId }) => [{ type: 'SavedJobs', id: userId }],
    }),
  }),
})

export const { useApplicationsQuery, useResumesQuery, useSavedJobsQuery, useSetJobSavedMutation } = seekerApi
export const { useApplicationActivityQuery, useSetFollowUpMutation } = seekerApi
