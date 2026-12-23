import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { api, STATUS_LABELS } from '../api.js';
import ListingCard from '../components/ListingCard.jsx';
import { toggleCompactCards } from '../store/uiSlice.js';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ listings: [], total: 0, pages: 1, page: 1 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const compact = useSelector((state) => state.ui.compactCards);
  const dispatch = useDispatch();

  useEffect(() => {
    setLoading(true);
    setError('');
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(`/api/listings?${params.toString()}`, { signal: controller.signal })
        .then(setResult)
        .catch((err) => { if (err.name !== 'AbortError') setError(err.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [params]);

  function update(name, value) {
    const next = new URLSearchParams(params);
    if (value === '' || value === false) next.delete(name);
    else next.set(name, String(value));
    if (name !== 'page') next.delete('page');
    setParams(next, { replace: ['q', 'maxPrice', 'minPrice'].includes(name) });
  }

  return (
    <section className="section">
      <h1>Search homes</h1>
      <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Search filters">
        <label>Keyword, area or city
          <input value={params.get('q') || ''} onChange={(e) => update('q', e.target.value)}
            placeholder="e.g. Bahawalpur" autoComplete="off" />
        </label>
        <label>Type
          <select value={params.get('type') || ''} onChange={(e) => update('type', e.target.value)}>
            <option value="">Rent and sale</option><option value="rent">Rent</option>
            <option value="sale">Sale</option>
          </select>
        </label>
        <label>Status
          <select value={params.get('status') || ''} onChange={(e) => update('status', e.target.value)}>
            <option value="">Any status</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>Minimum bedrooms
          <select value={params.get('minBedrooms') || ''}
            onChange={(e) => update('minBedrooms', e.target.value)}>
            <option value="">Any</option><option>1</option><option>2</option>
            <option>3</option><option>4</option><option>5</option>
          </select>
        </label>
        <label>Min price (PKR)
          <input type="number" min="0" value={params.get('minPrice') || ''}
            onChange={(e) => update('minPrice', e.target.value)} placeholder="Any" />
        </label>
        <label>Max price (PKR)
          <input type="number" min="0" value={params.get('maxPrice') || ''}
            onChange={(e) => update('maxPrice', e.target.value)} placeholder="No limit" />
        </label>
        <label>Sort
          <select value={params.get('sort') || 'newest'} onChange={(e) => update('sort', e.target.value)}>
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            <option value="priceAsc">Price: low to high</option>
            <option value="priceDesc">Price: high to low</option>
          </select>
        </label>
        <div className="checks">
          {['offer', 'furnished', 'parking'].map((field) => (
            <label key={field}>
              <input type="checkbox" checked={params.get(field) === 'true'}
                onChange={(e) => update(field, e.target.checked)} /> {field}
            </label>
          ))}
          <label>
            <input type="checkbox" checked={compact}
              onChange={() => dispatch(toggleCompactCards())} /> compact cards
          </label>
        </div>
        <button type="button" className="link-button" onClick={() => setParams({})}>
          Clear all filters
        </button>
      </form>
      {error && <p className="notice error" role="alert">{error}</p>}
      <p className="muted" aria-live="polite">
        {loading ? 'Loading…' : `${result.total} home(s) found`}
      </p>
      <div className="grid" aria-busy={loading}>
        {result.listings.map((item) => <ListingCard key={item.id} listing={item} />)}
      </div>
      {!loading && !result.listings.length && (
        <p className="notice">No homes match those filters yet. Try removing a filter or two.</p>
      )}
      <nav className="pagination" aria-label="Search result pages">
        <button type="button" disabled={result.page <= 1} onClick={() => update('page', result.page - 1)}>Previous</button>
        <span>Page {result.page} of {result.pages}</span>
        <button type="button" disabled={result.page >= result.pages}
          onClick={() => update('page', result.page + 1)}>Next</button>
      </nav>
    </section>
  );
}
