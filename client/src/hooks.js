import { useDispatch, useSelector } from 'react-redux';
import { api } from './api.js';
import { clearSession, setFavouriteIds, setUser } from './store/authSlice.js';
import { persistor } from './store/store.js';

// Convenience wrapper so pages keep a simple useAuth() shape while the
// state itself lives in Redux Toolkit + Redux Persist.
export function useAuth() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const favouriteIds = useSelector((state) => state.auth.favouriteIds);
  const status = useSelector((state) => state.auth.status);

  return {
    user,
    favouriteIds,
    loading: status === 'loading',
    setUser(nextUser) {
      if (nextUser) dispatch(setUser(nextUser));
      else dispatch(clearSession());
    },
    async logout() {
      await api('/api/auth/logout', { method: 'POST', body: {} }).catch(() => {});
      dispatch(clearSession());
      await persistor.purge();
    },
    async forgetSession() {
      dispatch(clearSession());
      await persistor.purge();
    },
    async toggleFavourite(listingId) {
      const data = await api(`/api/listings/${listingId}/favourite`, { method: 'POST', body: {} });
      dispatch(setFavouriteIds(data.favouriteIds));
      return data.isFavourite;
    },
  };
}
