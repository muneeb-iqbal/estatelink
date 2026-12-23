import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import GoogleButton from '../components/GoogleButton.jsx';
import { useAuth } from '../hooks.js';

const DEMO = [
  ['Seller demo', 'seller@estatelink.demo', 'DemoSeller123'],
  ['Buyer demo', 'buyer@estatelink.demo', 'DemoBuyer123'],
  ['Admin demo', 'admin@estatelink.demo', 'DemoAdmin123'],
];

function safeReturnTo(value) {
  // Only same-site paths, never an external redirect.
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/account';
}

export default function Auth({ mode }) {
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '', contactPhone: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api(`/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST', body: form,
      });
      setUser(data.user);
      navigate(returnTo);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section narrow">
      <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
      <p className="muted">
        {isRegister
          ? 'One account lets you save homes, list your own home, and contact owners.'
          : 'Sign in to manage your homes, see saved homes, and contact owners.'}
      </p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <form className="form" onSubmit={submit}>
        {isRegister && (
          <>
            <label>Full name
              <input required autoComplete="name" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label>Phone / WhatsApp
              <input autoComplete="tel" inputMode="tel" value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                placeholder="+92 300 0000000" />
            </label>
          </>
        )}
        <label>Email
          <input required type="email" autoComplete="email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>Password
          <input required type="password" minLength="8"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
          {isRegister && <small className="muted">At least 8 characters.</small>}
        </label>
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <GoogleButton returnTo={returnTo} />
      {!isRegister && (
        <div className="demo-box">
          <h2>Demo accounts (for the FYP presentation)</h2>
          {DEMO.map(([label, email, password]) => (
            <button key={email} type="button"
              onClick={() => setForm({ ...form, email, password })}>
              Fill {label}
            </button>
          ))}
        </div>
      )}
      <p>{isRegister
        ? <>Already registered? <Link to="/login">Sign in</Link></>
        : <>New to EstateLink? <Link to="/register">Create account</Link></>}</p>
    </section>
  );
}
