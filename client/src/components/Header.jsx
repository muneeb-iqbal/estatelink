import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../hooks.js';

const THEME_KEY = 'estatelink-theme';

function initialTheme() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme) {
    return document.documentElement.dataset.theme;
  }
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch { /* ignore */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function Header() {
  const { user, favouriteIds, logout } = useAuth();
  const navigate = useNavigate();
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [theme, setTheme] = useState(initialTheme);

  // Apply the theme; only an explicit toggle is persisted, so first-time
  // visitors keep following their system preference.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.background = theme === 'dark' ? '#0d1512' : '#fbfaf6';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0d1512' : '#fbfaf6');
  }, [theme]);

  // Follow live system changes until the user picks a theme themselves.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => {
      try {
        if (localStorage.getItem(THEME_KEY)) return;
      } catch { /* ignore */ }
      setTheme(event.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
    setTheme(next);
  }

  // Admins see how many listings are waiting for approval, right in the nav.
  useEffect(() => {
    if (user?.role !== 'admin') { setPendingApprovals(0); return; }
    api('/api/admin/summary')
      .then((data) => setPendingApprovals(data.pendingApprovals || 0))
      .catch(() => {});
  }, [user?.id, user?.role]);

  async function signOut() {
    await logout();
    navigate('/');
  }

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="EstateLink home">
        <span className="brand-mark" aria-hidden="true">EL</span>
        <span>EstateLink<small>Homes across Pakistan</small></span>
      </Link>
      <nav aria-label="Main navigation">
        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-pressed={theme === 'dark'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
          )}
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
        <NavLink to="/">Discover</NavLink>
        <NavLink to="/search">Search homes</NavLink>
        <NavLink to="/about">About</NavLink>
        {user ? (
          <>
            <NavLink to="/favourites">
              Saved{favouriteIds.length ? ` (${favouriteIds.length})` : ''}
            </NavLink>
            <NavLink to="/account">My account</NavLink>
            {user.role === 'admin' && (
              <NavLink to="/admin">
                Admin{pendingApprovals ? ` (${pendingApprovals} pending)` : ''}
              </NavLink>
            )}
            <Link className="button small" to="/listings/new">Add a home</Link>
            <button type="button" className="link-button" onClick={signOut}>Sign out</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Sign in</NavLink>
            <Link className="button small" to="/register">Create account</Link>
          </>
        )}
      </nav>
    </header>
  );
}
