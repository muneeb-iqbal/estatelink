import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../api.js';

// Auth/UI session state lives in Redux. Redux Persist remembers the signed-in
// user's public profile + saved-home ids so a refresh does not flash a
// logged-out screen, but the HttpOnly JWT cookie is the real authority:
// on every load we revalidate against GET /api/auth/me, and a 401 (expired
// or deleted account) clears the persisted state immediately.
export const revalidateSession = createAsyncThunk('auth/revalidate', async () => {
  const data = await api('/api/auth/me');
  return data.user;
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, favouriteIds: [], status: 'loading' },
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
      state.favouriteIds = action.payload?.favouriteIds || [];
      state.status = 'ready';
    },
    setFavouriteIds(state, action) {
      state.favouriteIds = action.payload;
      if (state.user) state.user.favouriteIds = action.payload;
    },
    clearSession(state) {
      state.user = null;
      state.favouriteIds = [];
      state.status = 'ready';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(revalidateSession.pending, (state) => { state.status = 'loading'; })
      .addCase(revalidateSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.favouriteIds = action.payload?.favouriteIds || [];
        state.status = 'ready';
      })
      .addCase(revalidateSession.rejected, (state) => {
        // Cookie missing/expired/account deleted: forget persisted UI state.
        state.user = null;
        state.favouriteIds = [];
        state.status = 'ready';
      });
  },
});

export const { setUser, setFavouriteIds, clearSession } = authSlice.actions;
export default authSlice.reducer;
