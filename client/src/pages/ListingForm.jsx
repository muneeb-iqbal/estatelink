import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, STATUS_LABELS } from '../api.js';
import { useAuth } from '../hooks.js';

const EMPTY = {
  title: '', description: '', address: '', city: '', price: '', discountPrice: '',
  offer: false, type: 'rent', bedrooms: 3, bathrooms: 2, areaMarla: '',
  furnished: false, parking: false, status: 'available', images: [],
};

export default function ListingForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { user, loading } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!editing) return;
    api(`/api/listings/${id}`)
      .then(({ listing }) => setForm({ ...listing, discountPrice: listing.discountPrice || '' }))
      .catch((err) => setError(err.message));
  }, [id, editing]);

  if (loading) return <p className="section" aria-busy="true">Loading…</p>;
  if (!user) {
    return (
      <section className="section narrow">
        <h1>{editing ? 'Edit your home' : 'List a home'}</h1>
        <p className="notice">
          Please <Link to={`/login?returnTo=${editing ? `/listings/${id}/edit` : '/listings/new'}`}>sign in</Link> before listing a home.
        </p>
      </section>
    );
  }

  function set(name, value) { setForm((old) => ({ ...old, [name]: value })); }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      let images = form.images;
      if (files.length) {
        if (files.length > 6) throw new Error('Choose at most 6 images.');
        const body = new FormData();
        files.forEach((file) => body.append('images', file));
        const uploaded = await api('/api/uploads', { method: 'POST', body });
        images = uploaded.images;
      }
      if (!images.length) throw new Error('Choose at least one image.');
      const payload = {
        title: form.title,
        description: form.description,
        address: form.address,
        city: form.city,
        price: Number(form.price),
        discountPrice: form.offer ? Number(form.discountPrice) : null,
        offer: form.offer,
        type: form.type,
        bedrooms: Number(form.bedrooms),
        bathrooms: Number(form.bathrooms),
        areaMarla: form.areaMarla ? Number(form.areaMarla) : null,
        furnished: form.furnished,
        parking: form.parking,
        status: form.status,
        images,
      };
      const data = await api(editing ? `/api/listings/${id}` : '/api/listings', {
        method: editing ? 'PATCH' : 'POST', body: payload,
      });
      navigate(`/listings/${data.listing.id}`);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  return (
    <section className="section narrow">
      <h1>{editing ? 'Edit your home' : 'List a home'}</h1>
      {error && <p className="notice error" role="alert">{error}</p>}
      {user.role !== 'admin' && (
        <p className="notice approval-notice">
          {editing
            ? 'Saving changes sends this listing back to the admin for approval. '
              + 'It stays hidden from the public until it is approved again.'
            : 'New listings are checked by the admin before they appear publicly. '
              + 'After you submit, your listing will show as “Pending approval” '
              + 'in My listings until the admin approves it.'}
        </p>
      )}
      <form className="form" onSubmit={submit}>
        <label>Title
          <input required minLength="4" maxLength="100" value={form.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="e.g. Sunlit family house near Canal Road" />
        </label>
        <label>Description
          <textarea required minLength="12" maxLength="3000" rows="5" value={form.description}
            onChange={(e) => set('description', e.target.value)} />
        </label>
        <label>Address
          <input required maxLength="180" value={form.address}
            onChange={(e) => set('address', e.target.value)} />
        </label>
        <label>City
          <input required maxLength="60" value={form.city}
            onChange={(e) => set('city', e.target.value)} />
        </label>
        <div className="two-col">
          <label>Type
            <select value={form.type} onChange={(e) => set('type', e.target.value)}>
              <option value="rent">For rent</option><option value="sale">For sale</option>
            </select>
          </label>
          <label>Status
            <select value={form.status} onChange={(e) => set('status', e.target.value)}>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>Price (PKR)
            <input required type="number" min="1" value={form.price}
              onChange={(e) => set('price', e.target.value)} />
          </label>
          <label>Bedrooms
            <input type="number" min="0" max="30" value={form.bedrooms}
              onChange={(e) => set('bedrooms', e.target.value)} />
          </label>
          <label>Bathrooms
            <input type="number" min="0" max="30" value={form.bathrooms}
              onChange={(e) => set('bathrooms', e.target.value)} />
          </label>
          <label>Area (marla)
            <input type="number" min="0" step="0.5" value={form.areaMarla || ''}
              onChange={(e) => set('areaMarla', e.target.value)} />
          </label>
        </div>
        <div className="checks">
          <label><input type="checkbox" checked={form.offer}
            onChange={(e) => set('offer', e.target.checked)} /> Offer price</label>
          <label><input type="checkbox" checked={form.furnished}
            onChange={(e) => set('furnished', e.target.checked)} /> Furnished</label>
          <label><input type="checkbox" checked={form.parking}
            onChange={(e) => set('parking', e.target.checked)} /> Parking</label>
        </div>
        {form.offer && (
          <label>Offer price (PKR, must be lower than the regular price)
            <input required type="number" min="1" value={form.discountPrice}
              onChange={(e) => set('discountPrice', e.target.value)} />
          </label>
        )}
        <label>Photos (1–6, JPG/PNG/WebP/GIF, max 5 MB each)
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple
            onChange={(e) => setFiles([...e.target.files])} />
          {files.length > 0 && <small className="muted">{files.length} photo(s) selected — these replace the current photos.</small>}
        </label>
        {form.images?.length > 0 && !files.length && (
          <div>
            <p className="muted">Current photos (remove any you do not want; choose files above to replace all):</p>
            <div className="thumbs">
              {form.images.map((src, index) => (
                <span key={src} className="thumb-edit">
                  <img src={src} alt={`Current photo ${index + 1}`} />
                  <button type="button"
                    onClick={() => set('images', form.images.filter((x) => x !== src))}>
                    Remove photo {index + 1}
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Saving…'
            : editing ? 'Save changes'
              : user.role === 'admin' ? 'Publish listing' : 'Submit for approval'}
        </button>
      </form>
    </section>
  );
}
