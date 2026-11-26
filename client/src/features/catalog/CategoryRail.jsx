import { Link } from 'react-router-dom';
import { useCatalog } from './catalogContext';
import s from './CategoryRail.module.css';

const QUICK_CATEGORIES = [
  { title: 'Авторские букеты', href: '/catalog?category=bouquets', photo: '/photos/sad-mone.jpg' },
  { title: 'Монобукеты', href: '/catalog?category=monobouquets', photo: '/photos/roza-rozovaya.jpg' },
  { title: 'Цветы в коробке', href: '/catalog?category=boxes', photo: '/photos/shlyapnaya-nezhnost.jpg' },
  { title: 'Композиции в корзинах', href: '/catalog?category=baskets', photo: '/photos/nabor-priyatnoe.jpg' },
  { title: 'Букеты в сумочках', href: '/catalog?category=handbags', photo: '/photos/lavandovyj-son.jpg' },
  { title: 'Все цветы', href: '/catalog?category=allflowers', photo: '/photos/gerbera.jpg' },
  { title: 'Подарки', href: '/catalog?category=gifts', photo: '/photos/nabor-priyatnoe.jpg' },
  { title: 'Открытки', href: '/catalog?category=cards', photo: '/photos/nabor-priyatnoe.jpg' },
];

export function CategoryRail() {
  const {categories=[]}=useCatalog();
  return (
    <section className={`container ${s.wrap}`} aria-label="Быстрый выбор">
      <div className={s.copy}>
        <p className="eyebrow">НАЧНИТЕ С ЛЮБИМОГО</p>
        <h2>Быстрый выбор</h2>
        <p className={s.lead}></p>
      </div>
      <div className={s.rail}>
        {QUICK_CATEGORIES.map((cat) => (
          <Link key={cat.title} to={cat.href} className={s.item}>
            <span className={s.thumb}><img src={cat.photo} alt="" loading="lazy" /></span>
            <span className={s.label}>{categories.find(c=>cat.href.includes(`category=${c.id}`))?.name || cat.title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
