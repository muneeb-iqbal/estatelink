import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { createTransform, persistReducer, persistStore } from 'redux-persist';
import authReducer from './authSlice.js';
import uiReducer from './uiSlice.js';

// Small localStorage adapter with the promise interface redux-persist
// expects. (Importing redux-persist/lib/storage breaks under the current
// bundler's CJS interop: the imported value has no getItem, which blanked
// the whole app — caught by Playwright screenshot testing on 2026-12-22.)
const storage = {
  getItem(key) {
    return Promise.resolve(window.localStorage.getItem(key));
  },
  setItem(key, value) {
    window.localStorage.setItem(key, value);
    return Promise.resolve();
  },
  removeItem(key) {
    window.localStorage.removeItem(key);
    return Promise.resolve();
  },
};

// Never persist the transient loading status; a rehydrated session always
// starts as "loading" until /api/auth/me confirms the JWT cookie.
const stripStatus = createTransform(
  (inbound) => ({ user: inbound.user, favouriteIds: inbound.favouriteIds }),
  (outbound) => ({ ...outbound, status: 'loading' }),
  { whitelist: ['auth'] },
);

const rootReducer = combineReducers({ auth: authReducer, ui: uiReducer });

const persistedReducer = persistReducer(
  {
    key: 'estatelink',
    storage,
    whitelist: ['auth', 'ui'],
    transforms: [stripStatus],
  },
  rootReducer,
);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({
    serializableCheck: {
      ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
    },
  }),
});

export const persistor = persistStore(store);
