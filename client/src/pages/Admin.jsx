import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPKR, STATUS_LABELS } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../hooks.js';
import { ApprovalBadge } from '../components/StatusBadge.jsx';

export default function Admin() {
  const { user, loading } = useAuth();
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [listings, setListings] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') return;
    Promise.all([api('/api/admin/summary'), api('/api/admin/users'), api('/api/admin/listings')])
      .then(([s, u, l]) => { setSummary(s); setUsers(u.users); setListings(l.listings); })
      .catch((err) => setError(err.message));
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <p className="section" aria-busy="true">Loading…</p>;
  if (!user || user.role !== 'admin') {
    return (
      <section className="section narrow">
        <h1>Admin</h1>
        <p className="notice">Admin access is required. Sign in with the admin demo account to view this page.</p>
      </section>
    );
  }

  async function deleteListing(listing) {
    if (!window.confirm(`Delete “${listing.title}” as admin?`)) return;
    try {
      await api(`/api/listings/${listing.id}`, { method: 'DELETE', body: {} });
      setListings((items) => items.filter((item) => item.id !== listing.id));
      setMessage('Listing deleted.');
    } catch (err) { setError(err.message); }
  }

  async function deleteUser(target) {
    if (!window.confirm(`Delete ${target.name} and their listings?`)) return;
    try {
      await api(`/api/admin/users/${target.id}`, { method: 'DELETE', body: {} });
      setUsers((items) => items.filter((item) => item.id !== target.id));
      setMessage('User deleted.');
    } catch (err) { setError(err.message); }
  }

  async function setApproval(listing, approvalStatus) {
    setError(''); setMessage('');
    try {
      const data = await api(`/api/admin/listings/${listing.id}/approval`, {
        method: 'PATCH', body: { approvalStatus },
      });
      setListings((items) => items.map(
        (item) => (item.id === listing.id ? { ...item, ...data.listing } : item),
      ));
      setSummary((old) => (old ? {
        ...old,
        pendingApprovals: Math.max(
          0, (old.pendingApprovals || 0) - (listing.approvalStatus === 'pending' ? 1 : 0),
        ),
      } : old));
      setMessage(`“${listing.title}” ${approvalStatus === 'approved' ? 'approved — it is now public.' : 'rejected — it stays hidden from the public.'}`);
    } catch (err) { setError(err.message); }
  }

  const pendingListings = listings.filter((item) => item.approvalStatus === 'pending');

  const stats = summary ? [
    ['Users', summary.users],
    ['Listings', summary.listings],
    ['For rent', summary.rent],
    ['For sale', summary.sale],
    ['Offers', summary.offers],
    ['Pending approvals', summary.pendingApprovals ?? pendingListings.length],
    ...Object.entries(summary.byStatus || {}).map(([status, count]) => [STATUS_LABELS[status], count]),
  ] : [];

  return (
    <section className="section">
      <h1>Admin overview</h1>
      <p className="muted">Moderation: approve or reject new listings, counts, users, and listings. All admin actions are checked on the server.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      {message && <p className="notice success" aria-live="polite">{message}</p>}
      {summary && (
        <div className="stats">
          {stats.map(([label, value]) => (
            <div key={label}><strong>{value}</strong><span>{label}</span></div>
          ))}
        </div>
      )}
      <h2>Pending approvals ({pendingListings.length})</h2>
      {pendingListings.length ? (
        <div className="approval-queue">
          {pendingListings.map((item) => (
            <article key={item.id} className="approval-item">
              <div>
                <strong><Link to={`/listings/${item.id}`}>{item.title}</Link></strong>
                <p className="muted">
                  {item.city} · {item.type === 'rent' ? 'For rent' : 'For sale'} ·{' '}
                  {formatPKR(item.offer && item.discountPrice ? item.discountPrice : item.price)}
                  {item.type === 'rent' ? ' / month' : ''} · Owner: {item.owner?.name || '—'}
                </p>
              </div>
              <div className="approval-actions">
                <button type="button" className="button small"
                  onClick={() => setApproval(item, 'approved')}>
                  Approve
                </button>
                <button type="button" className="button small secondary danger-outline"
                  onClick={() => setApproval(item, 'rejected')}>
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="notice success">No listings are waiting for approval.</p>
      )}

      <h2>Users</h2>
      <div className="table-wrap"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Saved homes</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
        <tbody>{users.map((item) => (
          <tr key={item.id}>
            <td>{item.name}</td><td>{item.email}</td><td>{item.role}</td>
            <td>{item.favouritesCount}</td>
            <td>{item.id !== user.id && (
              <button type="button" onClick={() => deleteUser(item)}>Delete</button>
            )}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <h2>Listings</h2>
      <div className="table-wrap"><table>
        <thead><tr><th>Title</th><th>City</th><th>Type</th><th>Status</th><th>Approval</th><th>Owner</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
        <tbody>{listings.map((item) => (
          <tr key={item.id}>
            <td><Link to={`/listings/${item.id}`}>{item.title}</Link></td>
            <td>{item.city}</td><td>{item.type}</td>
            <td><StatusBadge status={item.status} /></td>
            <td>
              {item.approvalStatus === 'approved' || !item.approvalStatus
                ? <span className="status-badge approval-badge approval-approved">Approved</span>
                : <ApprovalBadge approvalStatus={item.approvalStatus} />}
            </td>
            <td>{item.owner?.name}</td>
            <td>
              <div className="approval-actions">
                {item.approvalStatus === 'pending' && (
                  <>
                    <button type="button" onClick={() => setApproval(item, 'approved')}>Approve</button>
                    <button type="button" onClick={() => setApproval(item, 'rejected')}>Reject</button>
                  </>
                )}
                <button type="button" onClick={() => deleteListing(item)}>Delete</button>
              </div>
            </td>
          </tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}
