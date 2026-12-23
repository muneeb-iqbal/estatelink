import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks.js';

export default function FavouriteButton({ listingId, listingTitle }) {
  const { user, favouriteIds, toggleFavourite } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saved = favouriteIds.includes(listingId);

  if (!user) {
    return (
      <Link className="favourite-button" to={`/login?returnTo=/listings/${listingId}`}
        aria-label={`Sign in to save ${listingTitle}`}>
        <Heart filled={false} /> Save
      </Link>
    );
  }

  async function onClick() {
    setBusy(true);
    setError('');
    try {
      await toggleFavourite(listingId);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={`favourite-button${saved ? ' saved' : ''}`}
        onClick={onClick} disabled={busy} aria-pressed={saved}
        aria-label={`${saved ? 'Remove' : 'Save'} ${listingTitle} ${saved ? 'from' : 'to'} favourites`}>
        <Heart filled={saved} /> {saved ? 'Saved' : 'Save'}
      </button>
      {error && <span className="inline-error" role="alert">{error}</span>}
    </>
  );
}

function Heart({ filled }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"
      />
    </svg>
  );
}
