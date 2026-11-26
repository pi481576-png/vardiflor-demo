import { useFetch } from '../../shared/lib/useFetch';
import s from './CreditsPage.module.css';

export function CreditsPage() {
  const res = useFetch(() => fetch('/photos/credits.json').then((r) => r.json()), 'credits');
  const rows = Object.values(res.data ?? {});
  return (
    <div className="container section">
      <h1 className={s.title}>Авторы фотографий</h1>
      <p className="muted">Снимки взяты из Wikimedia Commons и используются на условиях указанных лицензий.</p>
      {res.error && <p className="err-box">Не удалось загрузить список.</p>}
      <ul className={s.list}>
        {rows.map((c) => (
          <li key={c.page}>
            <a href={c.page} target="_blank" rel="noreferrer noopener">{c.title.replace(/^File:/, '')}</a>
            <span className="muted small">{c.author || 'автор не указан'}, {c.license}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
