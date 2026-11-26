import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Field } from '../../shared/ui/Field';
import { useAuth } from './auth';
import s from './AuthPage.module.css';

export function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from || '/account';
  const [form, setForm] = useState({ name: '', phone: '+375', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const set = (name) => (e) => {
    setForm((f) => ({ ...f, [name]: e.target.value }));
    if (error?.field === name) setError(null);
  };
  const fe = (name) => (error?.field === name ? error.message : null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (isRegister) await register({ name: form.name, phone: form.phone, password: form.password });
      else await login({ phone: form.phone, password: form.password });
      nav(from, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const general = error && !error.field ? error.message : null;

  return (
    <div className={`container section ${s.wrap}`}>
      <aside className={s.side}>
        <h2>{isRegister ? 'Один аккаунт, все заказы на виду' : 'С возвращением'}</h2>
        <ul>
          <li>История заказов с составом и суммой</li>
          <li>Статус каждого заказа: от «принят» до «доставлен»</li>
          <li>Телефон подставится при оформлении</li>
        </ul>
      </aside>

      <form className={s.card} onSubmit={submit} noValidate>
        <h1>{isRegister ? 'Регистрация' : 'Вход'}</h1>
        {isRegister && (
          <Field id="name" label="Имя" error={fe('name')}>
            <input id="name" value={form.name} onChange={set('name')} autoComplete="name" aria-invalid={!!fe('name')} />
          </Field>
        )}
        <Field id="phone" label="Номер телефона" error={fe('phone')}>
          <input id="phone" type="tel" inputMode="tel" value={form.phone} onChange={set('phone')}
            autoComplete="tel" placeholder="+375 29 000-00-00" minLength={12} aria-invalid={!!fe('phone')} />
        </Field>
        <Field id="password" label="Пароль" error={fe('password')}>
          <input id="password" type="password" value={form.password} onChange={set('password')}
            autoComplete={isRegister ? 'new-password' : 'current-password'} aria-invalid={!!fe('password')} />
        </Field>
        {general && <p className="err-box" role="alert">{general}</p>}
        <button className="btn btn-primary block" disabled={busy}>
          {busy ? 'Подождите…' : isRegister ? 'Создать аккаунт' : 'Войти'}
        </button>
        <p className="muted small">
          {isRegister
            ? <>Уже есть аккаунт? <Link to="/login" state={{ from }} className={s.link}>Войти</Link></>
            : <>Нет аккаунта? <Link to="/register" state={{ from }} className={s.link}>Зарегистрироваться</Link></>}
        </p>
      </form>
    </div>
  );
}
