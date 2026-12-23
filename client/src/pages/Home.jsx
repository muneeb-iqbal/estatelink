import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import ListingCard from '../components/ListingCard.jsx';

function Section({ title, listings, to }) {
  if (!listings.length) return null;
  return (
    <section className="section">
      <div className="section-head"><h2>{title}</h2><Link to={to}>View all →</Link></div>
      <div className="grid">{listings.map((item) => <ListingCard key={item.id} listing={item} />)}</div>
    </section>
  );
}

export default function Home() {
  const [data, setData] = useState({ offers: [], rent: [], sale: [] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      api('/api/listings?offer=true&status=available&limit=4'),
      api('/api/listings?type=rent&status=available&limit=4'),
      api('/api/listings?type=sale&status=available&limit=4'),
    ]).then(([offers, rent, sale]) => setData({
      offers: offers.listings, rent: rent.listings, sale: sale.listings,
    })).catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Bahawalnagar · Bahawalpur · across Pakistan</p>
          <h1>Find a home that fits your life, not just your budget.</h1>
          <p>Browse homes for rent and sale, compare the essentials, save the ones you like, and contact the owner directly.</p>
          <form className="hero-search" role="search" onSubmit={(e) => {
            e.preventDefault();
            navigate(`/search?q=${encodeURIComponent(query)}`);
          }}>
            <label className="visually-hidden" htmlFor="hero-search-input">Search homes</label>
            <input id="hero-search-input" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a city, area, or home…" autoComplete="off" />
            <button className="button" type="submit">Search</button>
          </form>
          <div className="hero-points">
            <span>✓ Real database listings</span><span>✓ Owner contact</span><span>✓ Saved homes</span>
          </div>
        </div>
        <img src="/seed/house-canal-1.svg" alt="Illustrated EstateLink family house near Canal Road, Bahawalnagar" />
      </section>
      {error && <p className="notice error section" role="alert">{error}</p>}
      {loading && <p className="section" aria-busy="true">Loading homes…</p>}
      {!loading && !error && !data.offers.length && !data.rent.length && !data.sale.length && (
        <p className="notice section">No homes are listed yet. Be the first to <Link to="/listings/new">add a home</Link>.</p>
      )}
      <Section title="Current offers" listings={data.offers} to="/search?offer=true&status=available" />
      <Section title="Homes for rent" listings={data.rent} to="/search?type=rent&status=available" />
      <Section title="Homes for sale" listings={data.sale} to="/search?type=sale&status=available" />
    </>
  );
}
