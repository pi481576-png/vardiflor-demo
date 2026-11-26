import { Link } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { useStore } from '../stores/store';
import { Hero } from './hero/Hero';
import { CategoryRail } from './CategoryRail';
import { ReviewsSection } from '../reviews/ReviewsSection';
import { ShowcaseRow } from '../showcase/ShowcaseRow';
import s from './HomePage.module.css';

const FAQ = [
  ['Сколько готовится заказ?', 'Ориентировочное время подготовки букета — 60 минут после подтверждения заказа. На сложные композиции и в праздничные дни может понадобиться больше времени.'],
  ['Сколько стоит доставка?', 'Доставка по Минску — 25 BYN. Курьерскую перевозку осуществляет партнёрская служба Яндекс Доставка.'],
  ['Может ли курьер задержаться?', 'Да. Дорожная ситуация, погода и доступность курьеров иногда влияют на время приезда. Мы сообщим об изменениях, если они возникнут.'],
  ['Можно ли выбрать конкретный магазин?', 'Да. Выберите магазин в шапке сайта — каталог и витрина автоматически покажут товары именно этой точки.'],
  ['Можно ли купить рядом с домом?', 'Да, наши магазины находятся в разных районах Минска. Выберите удобный магазин в верхней части сайта и оформите самовывоз.'],
  ['Можно ли отправить цветы анонимно?', 'Мы не раскрываем информацию третьим лицам. Получатель может узнать ваше имя только с вашего согласия или из вашего сообщения в открытке.'],
  ['Что делать, если получатель отсутствует по адресу?', 'Мы свяжемся с вами и/или получателем, чтобы согласовать повторную доставку или другой вариант. Если вручение невозможно, цветы возвращаются в магазин.'],
];

export function HomePage() {
  const { current } = useStore();
  const showcase = useFetch(() => current ? api.products({ storeId: current.id, category: 'allbouquets', limit: 10, sort: 'popular' }) : Promise.resolve(null), `bouquets-${current?.id || 'none'}`);

  return (
    <>
      <CategoryRail />
      <Hero />

      <section className="container section">
        <div className={s.headRow}>
          <div>
            <p className="eyebrow">ПОПУЛЯРНАЯ КОЛЛЕКЦИЯ</p>
            <h2>Популярные букеты</h2>
          </div>
          <Link to="/catalog?category=allbouquets" className="link-btn">Все букеты ↗</Link>
        </div>
        <ShowcaseRow items={showcase.data?.items?.slice(0, 10)} loading={showcase.loading} />
      </section>

      <section className={`container ${s.service}`} aria-label="Почему выбирают VardiFlor">
        <div className={s.serviceIntro}><p className="eyebrow">ПОЧЕМУ МЫ</p><h2>Цветы с заботой с 2014 года</h2><p>С 2014 года мы помогаем находить правильные цветы для важных моментов. Подбираем свежие композиции, бережно оформляем букеты и внимательно относимся к каждому пожеланию.</p><Link className="link-btn" to="/catalog?category=allbouquets">Выбрать букет ↗</Link></div>
        <div className={s.serviceCards}>
          <div><span aria-hidden="true">✿</span><h3>С 2014 года</h3><p>Опыт флористов и внимание к деталям.</p></div>
          <div><span aria-hidden="true">♡</span><h3>Собираем вручную</h3><p>Каждый букет создаётся индивидуально.</p></div>
          <div><span aria-hidden="true">✧</span><h3>Букеты под настроение</h3><p>Подбираем цветы к вашему поводу.</p></div>
        </div>
      </section>

      <ReviewsSection />

      <section className={`container section ${s.faq}`}>
        <div>
          <p className="eyebrow">ПОЛЕЗНО ЗНАТЬ</p>
          <h2>Частые вопросы</h2>
          <p className="muted">Чтобы покупка цветов была лёгкой и понятной.</p>
          <img className={s.faqPhoto} src="/photos/oblako-pionov.jpg" alt="Цветочная композиция VardiFlor" loading="lazy" />
        </div>
        <div className={s.answers}>
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>
    </>
  );
}
