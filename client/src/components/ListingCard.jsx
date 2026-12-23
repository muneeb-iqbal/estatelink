import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { formatPKR } from '../api.js';
import FavouriteButton from './FavouriteButton.jsx';
import StatusBadge, { ApprovalBadge } from './StatusBadge.jsx';

export default function ListingCard({ listing }) {
  const compact = useSelector((state) => state.ui.compactCards);
  const price = listing.offer && listing.discountPrice ? listing.discountPrice : listing.price;
  return (
    <article className={`listing-card${compact ? ' compact' : ''}`}>
      <Link to={`/listings/${listing.id}`} aria-label={`View ${listing.title}`}>
        <img src={listing.images[0]} alt={`${listing.title}, ${listing.city}`} loading="lazy" />
      </Link>
      <div className="card-body">
        <div className="card-tags">
          <span>{listing.type === 'rent' ? 'For rent' : 'For sale'}</span>
          <StatusBadge status={listing.status} />
          <ApprovalBadge approvalStatus={listing.approvalStatus} />
          {listing.offer && <span className="offer">Offer</span>}
          <span>{listing.city}</span>
        </div>
        <h3><Link to={`/listings/${listing.id}`}>{listing.title}</Link></h3>
        <p className="muted">{listing.address}</p>
        <p className="price">
          {formatPKR(price)}{listing.type === 'rent' ? ' / month' : ''}
          {listing.offer && <s>{formatPKR(listing.price)}</s>}
        </p>
        <p className="facts">
          {listing.bedrooms} bed · {listing.bathrooms} bath
          {listing.areaMarla ? ` · ${listing.areaMarla} marla` : ''}
          {listing.furnished ? ' · Furnished' : ''}{listing.parking ? ' · Parking' : ''}
        </p>
        <FavouriteButton listingId={listing.id} listingTitle={listing.title} />
      </div>
    </article>
  );
}
