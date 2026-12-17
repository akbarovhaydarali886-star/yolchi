import { useId, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { afterAuthPath, safeNext, useAuth } from '../auth.jsx';

const TEXT = {
  login: {
    title: 'Kirish',
    lead: 'Bronlaringiz va tanlagan hududingiz shu hisobda saqlanadi.',
    submit: 'Kirish',
    busy: 'Kirilmoqda…',
    switchText: "Hisobingiz yo'qmi?",
    switchLink: "Ro'yxatdan o'tish",
  },
  register: {
    title: "Ro'yxatdan o'tish",
    lead: "Telefon raqamingiz va parol bilan hisob oching. Keyin hududingizni tanlaysiz.",
    submit: "Ro'yxatdan o'tish",
    busy: 'Hisob ochilmoqda…',
    switchText: 'Hisobingiz bormi?',
    switchLink: 'Kirish',
  },
};

export default function AuthPage({ mode }) {
  const t = TEXT[mode];
  const id = useId();
  const auth = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({ fullName: '', phone: '+998', password: '' });
  const [show, setShow] = useState(false);
  const [state, setState] = useState({ busy: false, error: null });

  if (auth.user) return <Navigate to={afterAuthPath(auth.user, next)} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: null });
    const phone = form.phone.replace(/[\s-()]/g, '');
    try {
      const user =
        mode === 'register'
          ? await auth.register({ fullName: form.fullName, phone, password: form.password })
          : await auth.login({ phone, password: form.password });
      navigate(afterAuthPath(user, next), { replace: true });
    } catch (err) {
      setState({ busy: false, error: err });
    }
  };

  const fieldError = (name) => state.error?.details?.find((d) => d.field === name)?.message;
  const other = mode === 'login' ? '/register' : '/login';
  const qs = next !== '/' ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <div className="auth">
      <div className="auth-card">
        <h1>{t.title}</h1>
        <p className="muted">{t.lead}</p>
        <form onSubmit={submit} noValidate>
          {mode === 'register' && (
            <label className="field" htmlFor={`${id}-name`}>
              <span>Ism va familiya</span>
              <input id={`${id}-name`} value={form.fullName} onChange={set('fullName')} autoComplete="name" required minLength={3} />
              {fieldError('fullName') && <small className="field-err">{fieldError('fullName')}</small>}
            </label>
          )}
          <label className="field" htmlFor={`${id}-phone`}>
            <span>Telefon raqami</span>
            <input id={`${id}-phone`} type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" required />
            {fieldError('phone') && <small className="field-err">{fieldError('phone')}</small>}
          </label>
          <label className="field" htmlFor={`${id}-pass`}>
            <span>Parol</span>
            <div className="pass">
              <input
                id={`${id}-pass`}
                type={show ? 'text' : 'password'}
                value={form.password}
                onChange={set('password')}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
              />
              <button type="button" className="btn btn-ghost" onClick={() => setShow((v) => !v)} aria-pressed={show}>
                {show ? 'Yashirish' : "Ko'rsatish"}
              </button>
            </div>
            {mode === 'register' && <small className="muted">Kamida 8 ta belgi: harf va raqam.</small>}
            {fieldError('password') && <small className="field-err">{fieldError('password')}</small>}
          </label>
          {state.error && !state.error.details && (
            <p className="form-error" role="alert">
              {state.error.message}
            </p>
          )}
          <button className="btn btn-primary auth-go" disabled={state.busy}>
            {state.busy ? t.busy : t.submit}
          </button>
        </form>
        <p className="auth-switch">
          {t.switchText} <Link to={`${other}${qs}`}>{t.switchLink}</Link>
        </p>
      </div>
    </div>
  );
}
