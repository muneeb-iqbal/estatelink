import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../hooks.js';

// "Continue with Google" (online version only).
// Rendered only when VITE_GOOGLE_CLIENT_ID was configured at build time.
// The Google Identity Services script is loaded only in that case, so the
// offline laptop demo never depends on Google. The ID token is verified by
// our server (POST /api/auth/google) before any session is issued.
export default function GoogleButton({ returnTo }) {
  // Public Client ID (not a secret): same on laptop and online so both
  // copies behave identically; env can still override it.
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    || '384917979394-vm8b18lgi541rsub3t24poptfukb7rda.apps.googleusercontent.com';
  const holder = useRef(null);
  const [error, setError] = useState('');
  const { setUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!clientId || !holder.current) return undefined;
    let cancelled = false;

    async function handleCredential(response) {
      try {
        const data = await api('/api/auth/google', {
          method: 'POST',
          body: { credential: response.credential },
        });
        setUser(data.user);
        navigate(returnTo || '/account');
      } catch (err) {
        setError(err.message);
      }
    }

    function render() {
      if (cancelled || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: handleCredential });
      window.google.accounts.id.renderButton(holder.current, {
        theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: 320,
      });
    }

    if (window.google?.accounts?.id) {
      render();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = render;
      script.onerror = () => setError('Google sign-in could not load. Use email and password.');
      document.head.appendChild(script);
    }
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  if (!clientId) {
    return (
      <p className="notice">
        Google sign-in is enabled in the online version once it is configured.
        This offline demo uses email and password so it works without internet.
      </p>
    );
  }
  return (
    <div className="google-box">
      <div ref={holder} aria-label="Continue with Google" />
      {error && <p className="notice error" role="alert">{error}</p>}
    </div>
  );
}
