import { Link } from 'react-router-dom';

export default function About() {
  return (
    <section className="section narrow about">
      <p className="eyebrow">About EstateLink</p>
      <h1>A simpler way to find and list homes in Pakistan.</h1>
      <p>
        EstateLink is a web-based real estate marketplace where owners list homes for rent or
        sale, and seekers search by city, area, price and essentials — then contact the owner
        directly by phone, WhatsApp or email. There is no middleman and no payment inside the
        app: EstateLink connects people, and the deal happens between them.
      </p>

      <h2>What you can do</h2>
      <ul>
        <li><strong>Browse and search</strong> homes across Pakistan with keyword, type, status,
          price, bedroom, furnished, parking and offer filters, sorting and pagination.</li>
        <li><strong>Save favourites</strong> and come back to them from your account.</li>
        <li><strong>List your home</strong> with up to six photos, an offer price, and a live
          status — available, reserved, sold or rented.</li>
        <li><strong>Contact owners directly</strong> once signed in; contact details stay hidden
          from guests.</li>
        <li><strong>Admin approval</strong> — every new listing is checked by the admin
          before it appears publicly, and the admin can reject or remove listings
          and users to keep the marketplace in order.</li>
      </ul>

      <h2>How it works</h2>
      <ol>
        <li>Create an account (email and password, or Google in the online version).</li>
        <li>Search for a home, or submit your own listing with photos — the admin
          approves it, then it goes public.</li>
        <li>Save the homes you like and contact the owner to arrange a visit.</li>
      </ol>

      <h2>Built as a Final Year Project</h2>
      <p>
        EstateLink is a Final Year Project by BS Computer Science students at Islamia
        University Bahawalpur (Bahawalnagar Campus). It is a MERN-stack application —
        MongoDB, Express, React and Node.js — with Redux Toolkit for client state, JWT
        cookie sessions, and hand-written responsive CSS. The same build runs offline on
        a laptop for demonstration and online as a hosted copy.
      </p>

      <div className="team-panel">
        <p className="team-title">Project Team</p>
        <div className="team-grid">
          <div className="team-member">
            <span className="team-avatar" aria-hidden="true">JB</span>
            <strong>Jawad Bilal</strong>
            <small>S23-1050</small>
          </div>
          <div className="team-member">
            <span className="team-avatar" aria-hidden="true">MI</span>
            <strong>Muneeb Iqbal</strong>
            <small>S23-1056</small>
          </div>
          <div className="team-member">
            <span className="team-avatar" aria-hidden="true">S</span>
            <strong>Slaahuddin</strong>
            <small>S23-1081</small>
          </div>
        </div>
      </div>
      <p>
        <Link className="button small" to="/search">Start searching</Link>{' '}
        <Link className="button small secondary" to="/listings/new">List your home</Link>
      </p>
    </section>
  );
}
