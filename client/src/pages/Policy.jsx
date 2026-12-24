export default function Policy({ kind }) {
  const privacy = kind === 'privacy';
  return (
    <section className="section narrow">
      <h1>{privacy ? 'Privacy Policy' : 'Terms of Service'}</h1>
      {privacy ? (
        <>
          <p>EstateLink is a Final Year Project real-estate marketplace. We store the account details you provide (name, email, phone if added), your listings, favourites and uploaded listing photos so the marketplace can work.</p>
          <p>If you sign in with Google, Google shares your name, email address and profile picture with EstateLink. We use these only to create and sign in to your EstateLink account. We do not sell your personal data.</p>
          <p>Your phone number is shown to signed-in users only when you choose to share it for listing enquiries. You can delete your account from your account page, which removes your listings and favourites.</p>
          <p>Contact: estatelink.fyp@gmail.com</p>
        </>
      ) : (
        <>
          <p>EstateLink is a Final Year Project marketplace for browsing and posting property listings for buying, selling and renting. By using it you agree to post only listings you have the right to advertise, with honest details and photos.</p>
          <p>Listings are reviewed before they appear publicly. EstateLink may reject or remove listings or accounts that misuse the platform. EstateLink does not handle payments or guarantee any property transaction; buyers and sellers deal directly with each other.</p>
          <p>Contact: estatelink.fyp@gmail.com</p>
        </>
      )}
    </section>
  );
}
