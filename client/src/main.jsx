import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { PersistGate } from 'redux-persist/integration/react';
import App from './App.jsx';
import { revalidateSession } from './store/authSlice.js';
import { persistor, store } from './store/store.js';
import './styles.css';

// The JWT cookie is the authority; persisted Redux state is only a UI cache
// until this revalidation confirms (or clears) the session.
store.dispatch(revalidateSession());

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <PersistGate loading={<p className="section">Loading EstateLink…</p>} persistor={persistor}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </PersistGate>
    </Provider>
  </React.StrictMode>,
);
