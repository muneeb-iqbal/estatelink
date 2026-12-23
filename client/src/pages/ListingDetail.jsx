import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatPKR, STATUS_LABELS } from '../api.js';
import FavouriteButton from '../components/FavouriteButton.jsx';
import StatusBadge, { ApprovalBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../hooks.js';

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [listing, setListing] = useState(null);
  const [image, setImage] = useState(0);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    setImage(0);
    api(`/api/listings/${id}`)
      .then((data) => setListing(data.listing))
      .catch((err) => setError(err.message));
  }, [id, user?.id]);

  if (error) return <p className="notice error section" role="alert">{error}</p>;
  if (!listing) return <p className="section" aria-busy="true">Loading home…</p>;
  const price = listing.offer && listing.discountPrice ? listing.discountPrice : listing.price;
  const isOwner = user && (user.id === listing.ownerId || user.role === 'admin');

  async function changeStatus(status) {
    setStatusMessage('');
    try {
      const data = await api(`/api/listings/${listing.id}/status`, {
        method: 'PATCH', body: { status },
      });
      setListing(data.listing);
      setStatusMessage(`Status changed to ${STATUS_LABELS[status]}.`);
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  return (
    <section className="section detail">
      <div>
        <img className="detail-image" src={listing.images[image]}
          alt={`${listing.title} — photo ${image + 1} of ${listing.images.length}`} />
        <div className="thumbs" role="group" aria-label="Listing photos">
          {listing.images.map((src, index) => (
            <button key={src} type="button" className={index === image ? 'active' : ''}
              onClick={() => setImage(index)} aria-pressed={index === image}
              aria-label={`Show photo ${index + 1} of ${listing.images.length}`}>
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="card-tags">
          <span>{listing.type === 'rent' ? 'For rent' : 'For sale'}</span>
          <StatusBadge status={listing.status} />
          <ApprovalBadge approvalStatus={listing.approvalStatus} />
          {listing.offer && <span className="offer">Offer</span>}
          <span>{listing.city}</span>
        </div>
        <h1>{listing.title}</h1>
        <p className="muted">{listing.address}</p>
        <p className="price big">
          {formatPKR(price)}{listing.type === 'rent' ? ' / month' : ''}
          {listing.offer && <s>{formatPKR(listing.price)}</s>}
        </p>
        <FavouriteButton listingId={listing.id} listingTitle={listing.title} />
        <dl className="facts-grid">
          <div><dt>Bedrooms</dt><dd>{listing.bedrooms}</dd></div>
          <div><dt>Bathrooms</dt><dd>{listing.bathrooms}</dd></div>
          <div><dt>Area</dt><dd>{listing.areaMarla ? `${listing.areaMarla} marla` : '—'}</dd></div>
          <div><dt>Furnished</dt><dd>{listing.furnished ? 'Yes' : 'No'}</dd></div>
          <div><dt>Parking</dt><dd>{listing.parking ? 'Yes' : 'No'}</dd></div>
          <div><dt>Status</dt><dd>{STATUS_LABELS[listing.status]}</dd></div>
        </dl>
        <p>{listing.description}</p>
        {listing.approvalStatus === 'pending' && (
          <p className="notice approval-notice" role="status">
            <strong>Pending admin approval.</strong> This listing is not public yet —
            only you and the admin can see it. It will appear in search and on the
            home page once the admin approves it.
          </p>
        )}
        {listing.approvalStatus === 'rejected' && (
          <p className="notice error approval-notice" role="status">
            <strong>Rejected by admin.</strong> This listing is not public. Edit it to
            fix any problems and save — saving sends it back for approval.
          </p>
        )}
        {isOwner && (
          <div className="contact-box">
            <h2>Manage this listing</h2>
            <label>Listing status
              <select value={listing.status} onChange={(e) => changeStatus(e.target.value)}>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            {statusMessage && <p aria-live="polite">{statusMessage}</p>}
            <p><Link to={`/listings/${listing.id}/edit`}>Edit this listing</Link></p>
          </div>
        )}
        <div className="contact-box">
          <h2>Contact the owner</h2>
          {user && listing.owner ? (
            <>
              <p><strong>{listing.owner.name}</strong></p>
              <p>
                Phone / WhatsApp:{' '}
                {listing.owner.contactPhone
                  ? <a href={`tel:${listing.owner.contactPhone.replace(/[^\d+]/g, '')}`}>{listing.owner.contactPhone}</a>
                  : 'Not provided'}
              </p>
              <p>Email: <a href={`mailto:${listing.owner.email}`}>{listing.owner.email}</a></p>
            </>
          ) : (
            <p>
              <Link to={`/login?returnTo=/listings/${listing.id}`}>Sign in</Link> to see the
              owner’s phone and email.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
