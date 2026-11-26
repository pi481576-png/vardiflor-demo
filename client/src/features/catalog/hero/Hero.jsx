import { Link } from 'react-router-dom';
import { useStore } from '../../stores/store';
import s from './Hero.module.css';

export function Hero() {
  const { current } = useStore();
  return <section className={s.hero}>
    <div className={`container ${s.shell}`}>
      <div className={s.copy}>
        <span className={s.kicker}><span className={s.dot}/>ЦВЕТОЧНАЯ МАСТЕРСКАЯ VARDIFLOR</span>
        <h1>Цветы, которые <em>говорят за вас</em></h1>
        <p>Авторские букеты и живые цветы для самых тёплых моментов. Выбирайте свой магазин, а мы соберём подарок с вниманием к каждой детали.</p>
        <div className={s.actions}>
          <Link className="btn btn-primary" to="/catalog?category=allbouquets">Выбрать букеты</Link>
          <Link className="btn btn-light" to="/catalog?category=allflowers">Выбрать цветы</Link>
        </div>
        <div className={s.notes}><span>Сборка около 60 минут</span><span>Доставка 25 BYN или самовывоз бесплатно</span></div>
      </div>
      <div className={s.visual} aria-label="Фирменный знак VardiFlor">
        <div className={s.lightOrbit} aria-hidden="true" />
        <div className={s.starField} aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => <span key={i} className={`${s.star} ${s[`star${i + 1}`]}`}>✦</span>)}
        </div>
        <div className={s.logoStage}>
          <img className={s.heroLogo} src="/vardiflor-logo-official.png" alt="Фирменный знак VardiFlor — золотая буква В и роза" fetchPriority="high" />
        </div>
        <div className={s.heroSignature}>Работаем с любовью к цветам с 2014 года <span aria-hidden="true">✧</span></div>
      </div>
    </div>
    <p className={s.storeLine}>Выбран магазин: <strong>{current?.name || 'загрузка…'}</strong>. В каждом магазине свой ассортимент — чтобы посмотреть другие букеты, переключите магазин в шапке сайта.</p>
  </section>;
}
