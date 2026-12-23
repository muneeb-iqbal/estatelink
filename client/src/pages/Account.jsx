import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, STATUS_LABELS } from '../api.js';
import ListingCard from '../components/ListingCard.jsx';
import { useAuth } from '../hooks.js';

export default function Account() {
  const { user, loading, favouriteIds, setUser, forgetSession } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', contactPhone: '', password: '' });
  const [listings, setListings] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    setForm({ name: user.name, email: user.email, contactPhone: user.contactPhone || '', password: '' });
    api('/api/listings/mine').then((data) => setListings(data.listings)).catch(() => {});
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <p className="section" aria-busy="true">Loading…</p>;
  if (!user) {
    return (
      <section className="section narrow">
        <h1>My account</h1>
        <p className="notice">Please <Link to="/login?returnTo=/account">sign in</Link> first.</p>
      </section>
    );
  }

  async function save(event) {
    event.preventDefault();
    setError(''); setMessage('');
    try {
      const body = { ...form };
      if (!body.password) delete body.password;
      const data = await api('/api/auth/me', { method: 'PATCH', body });
      setUser(data.user);
      setForm((old) => ({ ...old, password: '' }));
      setMessage('Profile saved.');
    } catch (err) { setError(err.message); }
  }

  async function changeStatus(listing, status) {
    setError(''); setMessage('');
    try {
      const data = await api(`/api/listings/${listing.id}/status`, {
        method: 'PATCH', body: { status },
      });
      setListings((items) => items.map((item) => (item.id === listing.id ? data.listing : item)));
      setMessage(`“${listing.title}” is now ${STATUS_LABELS[status]}.`);
    } catch (err) { setError(err.message); }
  }

  async function removeListing(listing) {
    if (!window.confirm(`Delete “${listing.title}” permanently?`)) return;
    try {
      await api(`/api/listings/${listing.id}`, { method: 'DELETE', body: {} });
      setListings((items) => items.filter((item) => item.id !== listing.id));
      setMessage('Listing deleted.');
    } catch (err) { setError(err.message); }
  }

  async function deleteAccount() {
    if (!window.confirm('Delete your account and all your listings? This cannot be undone.')) return;
    try {
      await api('/api/auth/me', { method: 'DELETE', body: {} });
      await forgetSession();
      navigate('/');
    } catch (err) { setError(err.message); }
  }

  return (
    <section className="section">
      <h1>My account</h1>
      <p className="muted">
        Signed in as {user.email} · role: {user.role} ·{' '}
        <Link to="/favourites">{favouriteIds.length} saved home(s)</Link>
      </p>
      {user.avatarUrl && <img className="avatar" src={user.avatarUrl} alt="Your profile" />}
      <label className="avatar-upload">Profile photo
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          setError(''); setMessage('');
          try {
            const body = new FormData(); body.append('images', file);
            const uploaded = await api('/api/uploads', { method: 'POST', body });
            const data = await api('/api/auth/me', { method: 'PATCH', body: { avatarUrl: uploaded.images[0] } });
            setUser(data.user); setMessage('Profile photo saved.');
          } catch (err) { setError(err.message); }
        }} />
      </label>
      {message && <p className="notice success" aria-live="polite">{message}</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <form className="form two-col" onSubmit={save}>
        <label>Full name
          <input autoComplete="name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>Email
          <input type="email" autoComplete="email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>Phone / WhatsApp
          <input autoComplete="tel" inputMode="tel" value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
        </label>
        <label>New password (optional)
          <input type="password" autoComplete="new-password" value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <button className="button" type="submit">Save profile</button>
      </form>

      <div className="section-head">
        <h2>My listings</h2><Link className="button small" to="/listings/new">Add a home</Link>
      </div>
      {listings.some((listing) => listing.approvalStatus === 'pending') && (
        <p className="notice approval-notice">
          Listings marked <strong>Pending approval</strong> are waiting for the admin
          to check them. They are not visible to the public yet.
        </p>
      )}
      {listings.some((listing) => listing.approvalStatus === 'rejected') && (
        <p className="notice error approval-notice">
          Listings marked <strong>Rejected</strong> were not approved by the admin.
          Edit and save one to send it for approval again.
        </p>
      )}
      <div className="grid">
        {listings.map((listing) => (
          <div key={listing.id}>
            <ListingCard listing={listing} />
            <div className="row-actions">
              <Link to={`/listings/${listing.id}/edit`}>Edit</Link>
              <label className="status-select">Status
                <select value={listing.status}
                  onChange={(e) => changeStatus(listing, e.target.value)}
                  aria-label={`Status of ${listing.title}`}>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={() => removeListing(listing)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      {!listings.length && <p className="notice">You have not listed a home yet.</p>}
      <button type="button" className="danger" onClick={deleteAccount}>Delete my account</button>
    </section>
  );
}
