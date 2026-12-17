import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { RequireAuth, useAuth } from './auth.jsx';
import Icon from './components/Icon.jsx';
import AccountPage from './pages/AccountPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import RegionPage from './pages/RegionPage.jsx';
import BookingPage from './pages/BookingPage.jsx';
import Home from './pages/Home.jsx';
import SearchPage from './pages/SearchPage.jsx';
import StationsPage from './pages/StationsPage.jsx';
import TransportPage from './pages/TransportPage.jsx';
import { useTheme } from './theme.js';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={dark ? "Kunduzgi rejimga o'tish" : "Tungi rejimga o'tish"}
      title={dark ? 'Kunduzgi rejim' : 'Tungi rejim'}
    >
      <Icon name={dark ? 'sun' : 'moon'} size={19} />
    </button>
  );
}

function UserNav() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) {
    return (
      <NavLink to="/login" className="nav-login">
        <Icon name="user" size={18} /> Kirish
      </NavLink>
    );
  }
  return (
    <NavLink to="/account" className="nav-user" title={user.region ? user.region.name : 'Hudud tanlanmagan'}>
      <Icon name="user" size={18} /> {user.fullName.split(' ')[0]}
      {user.region && <span className="nav-region">{user.region.city}</span>}
    </NavLink>
  );
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <a className="skip" href="#main">
        Asosiy qismga o'tish
      </a>
      <header className="topbar">
        <Link to="/" className="logo" aria-label="Yo'lchi, bosh sahifa">
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#5A2A1B" />
            <path d="M16 5l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#F5ECDC" />
          </svg>
          <span>Yo'lchi</span>
        </Link>
        <nav className="nav" aria-label="Asosiy menyu">
          <NavLink to="/bus">
            <Icon name="bus" size={18} /> Avtobus
          </NavLink>
          <NavLink to="/train">
            <Icon name="train" size={18} /> Poyezd
          </NavLink>
          <NavLink to="/plane">
            <Icon name="plane" size={18} /> Samolyot
          </NavLink>
          <NavLink to="/stations">
            <Icon name="pin" size={18} /> Vokzal va kassalar
          </NavLink>
          <NavLink to="/booking">
            <Icon name="ticket" size={18} /> Mening bronim
          </NavLink>
          <UserNav />
        </nav>
        <ThemeToggle />
      </header>

      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/stations" element={<StationsPage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/booking/:code" element={<BookingPage />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/region" element={<RequireAuth><RegionPage /></RequireAuth>} />
          <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
          <Route path="/:transport" element={<TransportPage />} />
          <Route
            path="*"
            element={
              <div className="page-head">
                <h1>Sahifa topilmadi</h1>
                <p>
                  Manzil noto'g'ri yozilgan bo'lishi mumkin. <Link to="/">Bosh sahifaga qaytish</Link>
                </p>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="footer">
        <div className="arch" aria-label="Texnik arxitektura">
          <h2>Qanday ishlaydi</h2>
          <ol>
            <li>
              <strong>React</strong>
              <span>brauzerda interfeys, 3D va xaritalar</span>
            </li>
            <li>
              <strong>Python gateway</strong>
              <span>FastAPI: so'rovni qabul qiladi, tekshiradi, keshlaydi</span>
            </li>
            <li>
              <strong>Node.js servis</strong>
              <span>Express: biznes-logika, bron va qidiruv</span>
            </li>
            <li>
              <strong>SQLite</strong>
              <span>tranzaksiyalar bilan ma'lumotlar bazasi</span>
            </li>
          </ol>
        </div>
        <p className="disclaimer">
          Portfolio loyihasi. Reyslar jadvali, narxlar va kassalar namunaviy ma'lumot; koordinatalar taxminiy. Xarita: OpenStreetMap, Google Maps, Yandex Maps.
        </p>
      </footer>
    </>
  );
}
