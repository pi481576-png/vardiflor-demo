import { useState } from 'react';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';

const style = {display:'grid',gap:18};
const translit = value => value.toLowerCase().trim().replace(/[а-яё]/g,c=>({а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'})[c]||'').replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,30);

const input = {width:'100%',padding:'11px 14px',border:'1px solid var(--line)',borderRadius:12,background:'#fff'};
const item = {padding:18,border:'1px solid var(--line)',background:'#fff',borderRadius:18,display:'grid',gap:14};
const row = {display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'};

export function CategoriesTab({onChanged}) {
  const [version,setVersion]=useState(0);
  const result=useFetch(()=>api.admin.categories(),`category-editor-${version}`);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [draft,setDraft]=useState({id:'',name:''});
  const [subDraft,setSubDraft]=useState({});
  const [open,setOpen]=useState('');
  const refresh=()=>{setVersion(v=>v+1);onChanged?.()};
  const act=async(callback)=>{setBusy(true);setError('');try{await callback();refresh()}catch(e){setError(e.message)}finally{setBusy(false)}};
  const cats=result.data?.categories||[];
  const subs=result.data?.subcategories||[];
  const rename=async(cat,isSub=false)=>{
    const name=window.prompt('Новое название',cat.name)?.trim();
    if(!name||name===cat.name)return;
    await act(()=>isSub?api.admin.renameSubcategory(cat.categoryId,cat.id,name):api.admin.renameCategory(cat.id,name));
  };
  const remove=async(cat,isSub=false)=>{
    if(!window.confirm(`Удалить «${cat.name}»? Товары с этой категорией/подкатегорией сначала нужно перенести.`))return;
    await act(()=>isSub?api.admin.deleteSubcategory(cat.categoryId,cat.id):api.admin.deleteCategory(cat.id));
  };
  return <section style={style}>
    <div><h2>Категории и подразделы</h2><p className="muted">Создавайте новые разделы и меняйте названия. Код (латиницей) — постоянная часть адреса ссылки и после создания не изменяется.</p></div>
    {error&&<p className="err-box" role="alert">{error}</p>}{result.error&&<p className="err-box">{result.error.message}</p>}
    <form style={{...item,gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',alignItems:'end'}} onSubmit={e=>{e.preventDefault();act(async()=>{await api.admin.createCategory({...draft,icon:'flower'});setDraft({id:'',name:''})})}}>
      <label className="field">Код раздела<input style={input} required pattern="[a-z][a-z0-9-]{1,29}" placeholder="example-flowers" value={draft.id} onChange={e=>setDraft(d=>({...d,id:translit(e.target.value)}))}/></label>
      <label className="field">Название<input style={input} required minLength={2} maxLength={70} placeholder="Например, Комнатные цветы" value={draft.name} onChange={e=>setDraft(d=>({...d,name:e.target.value}))}/></label>
      <button className="btn btn-primary btn-sm" disabled={busy}>+ Добавить категорию</button>
    </form>
    {result.loading&&<p>Загружаем категории…</p>}
    {cats.map(cat=><article key={cat.id} style={item}>
      <div style={{...row,justifyContent:'space-between'}}>
        <div><strong>{cat.name}</strong><p className="muted small">Код: {cat.id} · подразделов: {subs.filter(s=>s.categoryId===cat.id).length}</p></div>
        <div style={row}><button type="button" className="btn btn-light btn-sm" disabled={busy} onClick={()=>rename(cat)}>Переименовать</button><button type="button" className="btn btn-light btn-sm" disabled={busy} onClick={()=>remove(cat)}>Удалить</button><button type="button" className="btn btn-light btn-sm" onClick={()=>setOpen(open===cat.id?'':cat.id)}>{open===cat.id?'Свернуть':'Подразделы ↓'}</button></div>
      </div>
      {open===cat.id&&<div style={style}>
        <div style={{...row,alignItems:'stretch'}}>{subs.filter(s=>s.categoryId===cat.id).map(sub=><div key={sub.id} style={{...row,padding:'10px 12px',background:'var(--mist)',borderRadius:12}}><span>{sub.name}</span><small className="muted">({sub.id})</small><button type="button" title="Переименовать" disabled={busy} onClick={()=>rename(sub,true)}>✎</button><button type="button" title="Удалить" disabled={busy} onClick={()=>remove(sub,true)}>×</button></div>)}</div>
        <form onSubmit={e=>{e.preventDefault();const d=subDraft[cat.id]||{};act(async()=>{await api.admin.createSubcategory(cat.id,d);setSubDraft(v=>({...v,[cat.id]:{id:'',name:''}}))})}} style={{...row,alignItems:'end'}}>
          <label className="field">Код<input style={input} required pattern="[a-z][a-z0-9-]{1,29}" placeholder="classic" value={subDraft[cat.id]?.id||''} onChange={e=>setSubDraft(v=>({...v,[cat.id]:{...v[cat.id],id:translit(e.target.value)}}))}/></label>
          <label className="field">Название<input style={input} required minLength={2} maxLength={70} placeholder="Классические" value={subDraft[cat.id]?.name||''} onChange={e=>setSubDraft(v=>({...v,[cat.id]:{...v[cat.id],name:e.target.value}}))}/></label>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>+ Создать подраздел</button>
        </form>
      </div>}
    </article>)}
    <p className="muted small">Раздел с товарами удалить нельзя: сначала измените категории товаров в разделе «Товары». Названия применяются в каталоге после обновления страницы.</p>
  </section>;
}
