import { Link } from 'react-router-dom';
import { useStore } from '../features/stores/store';
import s from './Footer.module.css';

const catalog = [['Авторские букеты','/catalog?category=bouquets'],['Монобукеты','/catalog?category=monobouquets'],['Все цветы','/catalog?category=allflowers'],['Растения','/catalog?category=plants'],['Подарки','/catalog?category=gifts']];
const company = [['О компании','/about'],['Наши магазины','/stores'],['Оплата и доставка','/payment'],['Моя корзина','/cart']];
const buyers = [['Как оформить заказ','/how-to-order'],['Оплата через ЕРИП','/payment/erip'],['Оплата банковской картой','/payment/card'],['Договор публичной оферты','/public-offer']];
const legal = [['Политика обработки персональных данных','/privacy'],['Удаление аккаунта','/delete-account']];

function FooterLinks({ title, items }){return <div className={s.links}><h3>{title}</h3>{items.map(([name,path])=><Link key={path} to={path}>{name}</Link>)}</div>}
export function Footer(){
  const {stores}=useStore();
  return <footer className={s.footer}>
    <div className={`container ${s.grid}`}>
      <div className={s.about}><Link to="/" className={s.mark}>VardiFlor <span>✳</span></Link><p>Цветы, в которые влюбляются. Собираем с вниманием к каждой детали с 2014 года.</p></div>
      <FooterLinks title="Каталог" items={catalog}/>
      <FooterLinks title="Компания" items={company}/>
      <FooterLinks title="Покупателям" items={buyers}/>
      <FooterLinks title="Документы" items={legal}/>
    </div>
    <div className={`container ${s.storeStrip}`}><h3>Магазины</h3><div>{stores.map(st=><Link to={`/store/${encodeURIComponent(st.id)}`} key={st.id}>{st.name} — {st.address}</Link>)}</div></div>
    <div className={`container ${s.bottom}`}><span>© {new Date().getFullYear()} VardiFlor. Все права защищены.</span><Link to="/privacy">Персональные данные</Link><Link to="/public-offer">Публичная оферта</Link></div>
  </footer>;
}
