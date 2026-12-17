import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import SceneSlot from '../components/SceneSlot.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { TRANSPORTS, useApi } from '../lib.js';

const VALUES = [
  {
    icon: 'ticket',
    title: 'Uch transport, bitta qidiruv',
    text: "Avtobus, poyezd va samolyot reyslarini jo'nash vaqti va narxi bo'yicha yonma-yon solishtiring.",
  },
  {
    icon: 'user',
    title: 'Joylar aniq hisoblanadi',
    text: "Bron qilgan joyingiz shu zahoti band bo'ladi: bitta joy ikki yo'lovchiga sotilmaydi.",
  },
  {
    icon: 'pin',
    title: 'Vokzal va kassa yoningizda',
    text: "Viloyat va tumanlardagi vokzal, aeroport va kassalar xaritada. Yo'lni Google Maps yoki Yandex Maps'da oching.",
  },
];

const STEPS = [
  { title: "Yo'nalish va sanani tanlang", text: "Qayerdan, qayerga va qaysi kuni ketishingizni yozing." },
  { title: 'Reys va joyni bron qiling', text: "Klassni tanlang, ism va telefon raqamingizni qoldiring." },
  { title: "Elektron chipta bilan yo'lga chiqing", text: "Bron kodi \"Mening bronim\" sahifasida saqlanadi." },
];

function About({ stats }) {
  const routes = stats ? stats.routes.bus + stats.routes.train + stats.routes.plane : null;
  return (
    <section className="about" aria-labelledby="about-title">
      <div className="about-intro">
        <h2 id="about-title">Yo'lchi haqida</h2>
        <p className="about-lead">
          Yo'lchi avtobus, poyezd va samolyot chiptalarini bitta joyda qidirish va bron qilish xizmati. Qaysi transport qachon
          jo'naydi, qancha turadi va chiptani qayerdan olish mumkin: hammasini bir sahifada ko'rasiz.
        </p>
        {stats && (
          <p className="about-facts">
            Hozir saytda {routes} ta yo'nalish, {stats.trips.toLocaleString('ru-RU')} ta rejalashtirilgan reys, {stats.regions} ta
            hududdagi {stats.stations} ta vokzal va bekat hamda {stats.offices} ta chipta kassasi bor.
          </p>
        )}
      </div>

      <ul className="about-values">
        {VALUES.map((v) => (
          <li key={v.title}>
            <span className="about-icon" aria-hidden="true">
              <Icon name={v.icon} size={22} />
            </span>
            <h3>{v.title}</h3>
            <p>{v.text}</p>
          </li>
        ))}
      </ul>

      <div className="about-steps">
        <h3>Chipta qanday olinadi</h3>
        <ol>
          {STEPS.map((s) => (
            <li key={s.title}>
              <strong>{s.title}</strong>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function Home() {
  const { data: stats } = useApi(() => api.stats(), []);
  const { data: routes } = useApi(() => api.routes(), []);

  const summary = (t) => {
    if (!routes) return null;
    const list = routes.filter((r) => r.transport === t);
    const countries = new Set(list.filter((r) => r.to.country !== "O'zbekiston").map((r) => r.to.country));
    const cities = new Set(list.flatMap((r) => [r.from.city, r.to.city]));
    return { routes: list.length, countries: countries.size, cities: cities.size, priceFrom: Math.min(...list.map((r) => r.priceFrom)) };
  };

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Yo'lga chiqishdan oldin hammasi bir joyda</h1>
          <p className="hero-lead">
            Avtobus, poyezd va samolyot reyslari: jo'nash vaqti, bo'sh joylar va narxlar. Eng yaqin vokzal va aviakassani xaritadan toping.
          </p>
          <SearchForm />
        </div>
        <SceneSlot kind="diorama" fallbackKind="train" className="hero-scene" />
      </section>

      <About stats={stats} />

      <section className="modes" aria-label="Transport turlari">
        {Object.values(TRANSPORTS).map((t) => {
          const s = summary(t.key);
          return (
            <Link key={t.key} to={`/${t.key}`} className={`mode mode-${t.key}`}>
              <SceneSlot kind={t.key} interactive={false} className="mode-scene" />
              <div className="mode-body">
                <h2>{t.plural}</h2>
                <p>{t.lead}</p>
                {s && (
                  <dl className="mode-facts">
                    <div>
                      <dt>yo'nalish</dt>
                      <dd>{s.routes}</dd>
                    </div>
                    <div>
                      <dt>{s.countries ? 'davlat' : 'shahar'}</dt>
                      <dd>{s.countries || s.cities}</dd>
                    </div>
                  </dl>
                )}
                <span className="mode-cta">{t.plural}ni ko'rish</span>
              </div>
            </Link>
          );
        })}
      </section>

      <section className="nearby-cta">
        <div>
          <h2>Eng yaqin vokzal va kassani toping</h2>
          <p>
            {stats
              ? `${stats.regions} ta hudud bo'yicha ${stats.stations} ta vokzal, aeroport va bekat, ${stats.offices} ta chipta kassasi. Joylashuvingizni bersangiz, eng yaqinlari birinchi chiqadi.`
              : "Viloyat va tumanlardagi aeroportlar, aviakassalar, temir yo'l vokzallari va avtovokzallar."}
          </p>
        </div>
        <Link to="/stations" className="btn btn-light">
          Xaritada ko'rish
        </Link>
      </section>
    </>
  );
}
