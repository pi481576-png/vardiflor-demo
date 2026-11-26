import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { plural } from '../../shared/lib/format';
import { useCatalog } from './catalogContext';
import { useStore } from '../stores/store';
import { ProductGrid } from './ProductGrid';
import s from './CatalogPage.module.css';

const SORTS = [
  ['popular', 'Популярные'], ['cheap', 'Сначала дешевле'], ['expensive', 'Сначала дороже'],
  ['rating', 'По рейтингу'], ['new', 'Новинки'],
];

// Только тематические подразделы выбранной категории. Значения фильтруются на сервере.
const PRIMARY_CATEGORIES = [
  ['allbouquets','Все букеты'], ['bouquets','Авторские букеты'], ['monobouquets','Монобукеты'],
  ['boxes','Цветы в коробке'], ['baskets','Композиции в корзинах'], ['handbags','Букеты в сумочках'],
  ['allflowers','Все цветы'], ['plants','Растения'], ['orchids','Орхидеи'],
  ['gifts','Подарки'], ['cards','Открытки'], ['care','Уход и кашпо'],
];
const SECTION_OPTIONS = {
  allflowers:[['rose','Розы'],['peony','Пионы'],['tulip','Тюльпаны'],['hydrangea','Гортензии'],['chrysanthemum','Хризантемы'],['eustoma','Эустомы и альстромерии'],['seasonal','Полевые и сезонные'],['exotic','Экзотика']],
  roses:[['classic','Классические'],['peony','Пионовидные'],['spray','Кустовые']],
  plants:[['phalaenopsis','Орхидеи'],['green','Декоративно-лиственные'],['succulents','Суккуленты и флорариумы'],['flowering','Цветущие растения']],
  orchids:[['phalaenopsis','Фаленопсисы'],['cymbidium','Цимбидиумы'],['dendrobium','Дендробиумы']],
  gifts:[['toys','Мягкие игрушки'],['candles','Свечи'],['sweets','Сладости'],['balloons','Воздушные шары'],['vases','Вазы'],['sets','Подарочные наборы']],
  cards:[['greeting','Поздравительные'],['love','Романтические'],['universal','Универсальные']],
  care:[['planters','Кашпо и горшки'],['soil','Грунт'],['fertilizer','Удобрения']],
  bouquets:[['pastel','Нежные'],['bright','Яркие'],['seasonal','Сезонные']],
  monobouquets:[['rose','Из роз'],['tulip','Из тюльпанов'],['peony','Из пионов']],
  boxes:[['rose','С розами'],['peony','С пионами'],['mixed','Смешанные']],
  baskets:[['mixed','Цветочные корзины'],['seasonal','Сезонные']],
  handbags:[['mixed','Смешанные'],['rose','С розами']],
};


function FilterSelect({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const current = options.find(([id]) => id === value)?.[1] || options[0]?.[1] || label;
  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const keyboard = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', keyboard); };
  }, [open]);
  return <div className={s.filter} ref={root}>
    <button type="button" className={s.filterButton} aria-label={`${label}: ${current}`} aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen(o => !o)}>
      <span>{current}</span><span className={s.filterChevron} aria-hidden="true">⌄</span>
    </button>
    {open && <div role="listbox" aria-label={label} className={s.filterMenu}>
      {options.map(([id, text]) => <button key={id || 'all'} type="button" role="option" aria-selected={id === value} className={id === value ? s.selected : ''}
        onClick={() => { onChange(id); setOpen(false); }}>{text}</button>)}
    </div>}
  </div>;
}

export function CatalogPage() {
  const [sp, setSp] = useSearchParams();
  const params = Object.fromEntries(sp);
  const { occasions, categories, subcategories = [] } = useCatalog();
  const { current } = useStore();
  const list = useFetch(() => current ? api.products({ ...params, storeId: current.id }) : Promise.resolve(null), `${sp.toString()}-${current?.id ?? 'pending'}`);

  const set = (name, value) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(name, value); else next.delete(name);
    if (name === 'category') { next.delete('family'); next.delete('subcategory'); next.delete('kind'); next.delete('sub'); }
    setSp(next);
  };

  const items = list.data?.items;
  const total = list.data?.total ?? 0;

  return (
    <div className="container section">
      <p className="eyebrow">Коллекция VardiFlor · {current?.name || 'Магазин'}</p>
      <h1 className={s.title}>Цветы, которые говорят за вас</h1>
      <div className={s.bar}>
        <div className="chips">
          <button className={`chip ${!params.category ? 'on' : ''}`} onClick={() => set('category', '')}>Весь каталог</button>
          {[...PRIMARY_CATEGORIES, ...categories.filter(c=>!PRIMARY_CATEGORIES.some(([id])=>id===c.id) && !['single','roses','peonies','tulips'].includes(c.id)).map(c=>[c.id,c.name])].map(([id, name]) => (
            <button key={id} className={`chip ${params.category === id ? 'on' : ''}`} onClick={() => set('category', id)}>{categories.find(c=>c.id===id)?.name || name}</button>
          ))}
        </div>
        <div className={s.filters}>
          <FilterSelect label="Повод" value={params.occasion || ''} options={[['', 'Любой повод'], ...occasions.map(o => [o.id, o.name])]} onChange={v => set('occasion', v)}/>
          <FilterSelect label="Акции" value={params.discount || ''} options={['Все товары', 'Со скидкой'].map((v,i)=>[i ? '1' : '',v])} onChange={v => set('discount', v)}/>
          <FilterSelect label="Сортировка" value={params.sort || 'popular'} options={SORTS} onChange={v => set('sort', v)}/>
        </div>
      </div>

      {(params.category === 'allflowers' || subcategories.some(x=>x.categoryId===params.category)) && (
        <div className={s.subsections} aria-label="Подкатегории">
          <button className={`chip ${!params.family && !params.subcategory ? 'on' : ''}`} onClick={() => {
            const next = new URLSearchParams(sp); next.delete('family'); next.delete('subcategory'); setSp(next);
          }}>Все {params.category === 'allflowers' ? 'цветы' : 'в разделе'}</button>
          {(params.category === 'allflowers' ? SECTION_OPTIONS.allflowers : subcategories.filter(x=>x.categoryId===params.category).map(x=>[x.id,x.name])).map(([id,label]) => {
            const queryKey = params.category === 'allflowers' ? 'family' : 'subcategory';
            return <button key={id} className={`chip ${params[queryKey] === id ? 'on' : ''}`} onClick={() => {
              const next = new URLSearchParams(sp);
              next.set(queryKey,id);
              next.delete(queryKey === 'family' ? 'subcategory' : 'family');
              setSp(next);
            }}>{label}</button>;
          })}
          {params.category === 'allflowers' && params.family === 'rose' && (
            <div className={s.nested} aria-label="Виды роз">
              <span>Виды роз:</span>
              {[['classic','Классические'],['peony','Пионовидные'],['spray','Кустовые']].map(([id,label]) => <button key={id} className={`chip ${params.subcategory === id ? 'on' : ''}`} onClick={() => set('subcategory',params.subcategory===id?'':id)}>{label}</button>)}
            </div>
          )}
        </div>
      )}

      <p className={`muted ${s.count}`} aria-live="polite">
        {params.q ? `По запросу «${params.q}»: ` : ''}
        {items ? (params.category === 'allflowers'
          ? `${total} ${plural(total, 'цветок', 'цветка', 'цветов')}`
          : `${total} ${plural(total, 'букет', 'букета', 'букетов')}`)
          : 'Загружаем…'}
      </p>
      {list.error && <p className="err-box">{list.error.message}</p>}
      {items && total === 0 && (
        <div className={s.empty}>
          <p>Ничего не найдено. Сбросьте фильтры или измените запрос.</p>
          <button className="btn btn-dark btn-sm" onClick={() => setSp({})}>Сбросить фильтры</button>
        </div>
      )}
      <ProductGrid items={items} loading={list.loading} />
    </div>
  );
}
