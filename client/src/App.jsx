import { Link, Route, Routes } from 'react-router-dom';
import Header from './components/Header.jsx';
import About from './pages/About.jsx';
import Account from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';
import Auth from './pages/Auth.jsx';
import Favourites from './pages/Favourites.jsx';
import Home from './pages/Home.jsx';
import ListingDetail from './pages/ListingDetail.jsx';
import ListingForm from './pages/ListingForm.jsx';
import Policy from './pages/Policy.jsx';
import Search from './pages/Search.jsx';

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/about" element={<About />} />
          <Route path="/privacy" element={<Policy kind="privacy" />} />
          <Route path="/terms" element={<Policy kind="terms" />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/account" element={<Account />} />
          <Route path="/favourites" element={<Favourites />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/listings/new" element={<ListingForm />} />
          <Route path="/listings/:id/edit" element={<ListingForm />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route
            path="*"
            element={(
              <section className="section narrow">
                <h1>Page not found</h1>
                <p>That page does not exist. <Link to="/">Go to the home page</Link>.</p>
              </section>
            )}
          />
        </Routes>
      </main>
      <footer>
        <strong>EstateLink</strong> · Real Estate Marketplace · Final Year Project,
        Islamia University Bahawalpur (Bahawalnagar Campus) · <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
      </footer>
    </>
  );
}
