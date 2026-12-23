import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import ListingCard from '../components/ListingCard.jsx';
import { useAuth } from '../hooks.js';

export default function Favourites() {
  const { user, loading, favouriteIds } = useAuth();
  const [listings, setListings] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!user) { setBusy(false); return; }
    setBusy(true);
    api('/api/listings/favourites')
      .then((data) => setListings(data.listings))
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false));
    // Refetch when a home is saved/unsaved from this page.
  }, [user, favouriteIds.length]);

  if (loading) return <p className="section">Loading…</p>;
  if (!user) {
    return (
      <section className="section narrow">
        <h1>Saved homes</h1>
        <p className="notice">
          Please <Link to="/login?returnTo=/favourites">sign in</Link> to see the homes you saved.
        </p>
      </section>
    );
  }

  return (
    <section className="section">
      <h1>Saved homes</h1>
      <p className="muted">Homes you saved with the Save button, kept on your account.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      {busy && <p aria-busy="true">Loading your saved homes…</p>}
      <div className="grid">
        {listings.map((item) => <ListingCard key={item.id} listing={item} />)}
      </div>
      {!busy && !listings.length && (
        <p className="notice">
          You have not saved any home yet. Browse <Link to="/search">search results</Link> and
          tap <strong>Save</strong> on a home you like.
        </p>
      )}
    </section>
  );
}
