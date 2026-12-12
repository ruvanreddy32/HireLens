import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { api } from '../../services/api'

// Async Thunks
export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const response = await api.login({ email, password })
      if (response?.accessToken) {
        localStorage.setItem('hirelens_token', response.accessToken)
      }
      if (response?.refreshToken) {
        localStorage.setItem('hirelens_refresh_token', response.refreshToken)
      }
      return response
    } catch (err) {
      if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
        return rejectWithValue('Unable to connect to the server. Please make sure the service is running and try again.')
      }
      return rejectWithValue(err.message || 'Login failed')
    }
  }
)

export const registerUser = createAsyncThunk(
  'auth/registerUser',
  async ({ name, email, password, role, companyName }, { rejectWithValue }) => {
    try {
      const response = await api.register({
        name,
        email,
        password,
        role: role.toUpperCase(),
        ...(companyName ? { companyName } : {}),
      })
      if (response?.accessToken) {
        localStorage.setItem('hirelens_token', response.accessToken)
      }
      if (response?.refreshToken) {
        localStorage.setItem('hirelens_refresh_token', response.refreshToken)
      }
      return response
    } catch (err) {
      if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
        return rejectWithValue('Unable to connect to the server. Please make sure the service is running and try again.')
      }
      return rejectWithValue(err.message || 'Registration failed')
    }
  }
)

export const initializeAuth = createAsyncThunk(
  'auth/initializeAuth',
  async (_, { rejectWithValue }) => {
    const token = localStorage.getItem('hirelens_token')
    const refreshToken = localStorage.getItem('hirelens_refresh_token')
    if (!token && !refreshToken) return null
    try {
      const user = await api.getMe()
      return user
    } catch (err) {
      localStorage.removeItem('hirelens_token')
      localStorage.removeItem('hirelens_refresh_token')
      return rejectWithValue(err.message)
    }
  }
)

export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  await api.logout()
})

const initialState = {
  user: null,
  role: null,
  isAuthenticated: false,
  loading: false,
  error: null,
}

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuth: (state) => {
      state.user = null
      state.role = null
      state.isAuthenticated = false
      state.loading = false
      state.error = null
    },
    clearAuthError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    // Login
    builder.addCase(loginUser.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(loginUser.fulfilled, (state, action) => {
      state.loading = false
      state.user = action.payload.user
      state.role = action.payload.user?.role ? action.payload.user.role.toLowerCase() : null
      state.isAuthenticated = true
      state.error = null
    })
    builder.addCase(loginUser.rejected, (state, action) => {
      state.loading = false
      state.error = action.payload || 'Failed to sign in'
    })

    // Logout
    builder.addCase(logoutUser.pending, (state) => {
      state.user = null
      state.role = null
      state.isAuthenticated = false
      state.loading = false
      state.error = null
    })

    // Register
    builder.addCase(registerUser.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(registerUser.fulfilled, (state, action) => {
      state.loading = false
      state.user = action.payload.user
      state.role = action.payload.user?.role ? action.payload.user.role.toLowerCase() : null
      state.isAuthenticated = true
      state.error = null
    })
    builder.addCase(registerUser.rejected, (state, action) => {
      state.loading = false
      state.error = action.payload || 'Failed to register'
    })

    // Initialize Auth
    builder.addCase(initializeAuth.pending, (state) => {
      state.loading = true
    })
    builder.addCase(initializeAuth.fulfilled, (state, action) => {
      state.loading = false
      if (action.payload) {
        state.user = action.payload
        state.role = action.payload.role ? action.payload.role.toLowerCase() : null
        state.isAuthenticated = true
      }
    })
    builder.addCase(initializeAuth.rejected, (state) => {
      state.loading = false
      state.user = null
      state.role = null
      state.isAuthenticated = false
    })
  },
})

export const { clearAuth, clearAuthError } = authSlice.actions
export default authSlice.reducer
