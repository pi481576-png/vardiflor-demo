import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../shared/lib/api';

const CATEGORIES = { bouquets:'Авторские букеты', roses:'Розы', peonies:'Пионы', tulips:'Тюльпаны', boxes:'Цветы в коробках', plants:'Комнатные растения', orchids:'Орхидеи', cacti:'Кактусы', gifts:'Подарки', single:'Цветы поштучно', baskets:'Цветочные корзины' };
const base = 'VardiFlor — цветы и букеты с доставкой по Минску';
function setMeta(name, content) {
  let el = document.querySelector(`meta[name="${name}"]`);
  if(!el){el=document.createElement('meta');el.name=name;document.head.append(el);}
  el.content=content;
}
export function SeoManager(){
  const location = useLocation();
  useEffect(()=>{
    let cancelled=false;
    const canonical=document.querySelector('link[rel="canonical"]')||document.createElement('link');
    canonical.rel='canonical'; canonical.href=window.location.origin+location.pathname;
    if(!canonical.parentNode)document.head.append(canonical);
    document.querySelector('#vf-product-ld')?.remove();
    if(location.pathname.startsWith('/admin')||location.pathname.startsWith('/account')||location.pathname.startsWith('/cart')||location.pathname.startsWith('/checkout')||location.pathname.startsWith('/confirm')||location.pathname==='/login'||location.pathname==='/register'||location.pathname==='/delete-account'||(location.pathname==='/catalog' && location.search))setMeta('robots','noindex, nofollow');
    else setMeta('robots','index, follow');
    document.title=base;
    setMeta('description','Цветы и букеты в Минске от VardiFlor: авторские букеты, розы, пионы и подарки. Доставка по Минску или самовывоз из выбранного магазина.');
    const og = (key, value) => {
      let node = document.querySelector(`meta[property="${key}"]`);
      if (!node) { node = document.createElement('meta'); node.setAttribute('property', key); document.head.append(node); }
      node.setAttribute('content', value);
    };
    og('og:type', 'website');
    og('og:site_name', 'VardiFlor');
    og('og:url', canonical.href);
    og('og:title', document.title);
    og('og:description', 'Букеты и цветы в Минске. Доставка и самовывоз из выбранного магазина.');
    og('og:locale', 'ru_BY');
    setMeta('twitter:card', 'summary_large_image');
    const infoTitles={
      '/about':'О компании VardiFlor — цветочная мастерская с 2014 года',
      '/stores':'Наши магазины в Минске — VardiFlor',
      '/payment':'Оплата и получение заказа — VardiFlor',
      '/privacy':'Политика обработки персональных данных — VardiFlor',
      '/delete-account':'Удаление аккаунта — VardiFlor',
      '/how-to-order':'Как оформить заказ — VardiFlor',
      '/payment/erip':'Оплата через ЕРИП — VardiFlor',
      '/payment/card':'Оплата банковской картой — VardiFlor',
      '/public-offer':'Договор публичной оферты — VardiFlor',
    };
    if(infoTitles[location.pathname]){
      document.title=infoTitles[location.pathname];
      setMeta('description',`${infoTitles[location.pathname]}. Информация об интернет-магазине VardiFlor, условиях получения и обслуживания в Минске.`);
    }
    if(location.pathname==='/catalog'){
      const category=new URLSearchParams(location.search).get('category');
      const label=CATEGORIES[category]||'Цветы и букеты';
      document.title=`${label} в Минске — VardiFlor`;
      setMeta('description',`${label} в Минске: фотографии, цены, ассортимент по магазинам VardiFlor. Выбирайте букет и оформляйте доставку по Минску.`);
    }
    if(location.pathname.startsWith('/p/')){
      const slug=location.pathname.slice(3);
      api.product(slug).then(data=>{
        if(cancelled||!data?.product)return;
        const product=data.product;
        document.title=`${product.name} — купить в Минске | VardiFlor`;
        setMeta('description',`${product.name}. ${product.description}`.slice(0,160));
        og('og:type', 'product');
        og('og:title', document.title);
        og('og:description', `${product.name}. ${product.description}`.slice(0,160));
        const firstPhoto = product.photos?.[0] || product.photo;
        if (firstPhoto) og('og:image', new URL(firstPhoto, window.location.origin).href);
        const ld={ '@context':'https://schema.org','@type':'Product',name:product.name,description:product.description,image:(product.photos||[product.photo]).map(u=>new URL(u,window.location.origin).href),offers:{'@type':'Offer',priceCurrency:'BYN',price:(product.price/100).toFixed(2),url:window.location.href}};
        const script=document.createElement('script');script.id='vf-product-ld';script.type='application/ld+json';script.textContent=JSON.stringify(ld);document.head.append(script);
      }).catch(()=>{});
    }
    og('og:title', document.title);
    return()=>{cancelled=true;document.querySelector('#vf-product-ld')?.remove()};
  },[location.pathname,location.search]);
  return null;
}
