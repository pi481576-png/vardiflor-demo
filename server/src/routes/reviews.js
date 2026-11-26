import { Router } from 'express';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { requireUser, requireAdmin } from './auth.js';
export function reviewsRouter(db) {
 const r=Router();
 const uploads=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','..','uploads');
 fs.mkdirSync(uploads,{recursive:true});
 r.get('/reviews', (_req,res)=>{
   const rows=db.prepare('SELECT r.id,r.product_id AS productId,p.slug AS productSlug,p.name AS productName,p.hidden AS productHidden,r.author,r.rating,r.text,r.photo,r.created_at AS createdAt FROM site_reviews r JOIN products p ON p.id=r.product_id WHERE r.approved = 1 ORDER BY r.id DESC LIMIT 30').all();
   res.json({items:rows});
 });
 r.post('/reviews', requireUser, (req,res)=>{
   const b=z.object({
     rating:z.number().int().min(1).max(5),
     text:z.string().trim().min(10).max(1500),
     productId:z.number().int().positive(),
     orderItemId:z.number().int().positive(),
   }).strict().parse(req.body);
   const purchased=db.prepare(`SELECT oi.id FROM order_items oi JOIN orders o ON o.id=oi.order_id
     WHERE oi.id=? AND oi.product_id=? AND o.user_id=? AND o.status='delivered'`).get(b.orderItemId,b.productId,req.user.id);
   if(!purchased)return res.status(403).json({error:'Отзыв доступен только по доставленной покупке этого товара'});
   const author=req.user.name.trim().slice(0,60);
   try {
     const result=db.prepare(`INSERT INTO site_reviews
       (user_id,author,rating,text,created_at,product_id,order_item_id) VALUES (?,?,?,?,?,?,?)`)
       .run(req.user.id,author,b.rating,b.text,new Date().toISOString(),b.productId,b.orderItemId);
     return res.status(201).json({id:Number(result.lastInsertRowid),message:'Отзыв отправлен на модерацию'});
   } catch(err) {
     if(err.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({error:'Для этой покупки отзыв уже оставлен'});
     throw err;
   }
 });
 r.post('/reviews/:id/photo', requireUser, (req,res)=>{
   const row=db.prepare('SELECT id,user_id,photo,approved FROM site_reviews WHERE id = ?').get(Number(req.params.id));
   if(!row || row.user_id!==req.user.id || row.approved) return res.status(404).json({error:'Отзыв не найден или уже опубликован'});
   if(row.photo) return res.status(409).json({error:'Фотография уже добавлена'});
   const buf=req.body;
   if(!Buffer.isBuffer(buf)||!buf.length||buf.length>2_500_000)return res.status(400).json({error:'Фото не более 2,5 МБ'});
   const jpg=buf[0]===255&&buf[1]===216&&buf[2]===255;
   const png=buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
   const webp=buf.subarray(0,4).toString()==='RIFF'&&buf.subarray(8,12).toString()==='WEBP';
   const ext=jpg?'.jpg':png?'.png':webp?'.webp':null;
   if(!ext)return res.status(415).json({error:'Нужен JPEG, PNG или WebP'});
   const name='review-'+randomBytes(16).toString('hex')+ext;
   fs.writeFileSync(path.join(uploads,name),buf,{flag:'wx'});
   const url='/uploads/'+name;
   db.prepare('UPDATE site_reviews SET photo = ? WHERE id = ?').run(url,row.id);
   res.status(201).json({photo:url});
 });
 r.get('/my/reviews',requireUser,(req,res)=>{
   res.json({items:db.prepare('SELECT product_id AS productId, order_item_id AS orderItemId, id, approved, created_at AS createdAt FROM site_reviews WHERE user_id=?').all(req.user.id)});
 });
 r.get('/admin/reviews',requireAdmin,(_req,res)=>{
   res.json({items:db.prepare('SELECT r.id,r.product_id AS productId,p.name AS productName,p.hidden AS productHidden,r.author,r.rating,r.text,r.photo,r.approved,r.created_at AS createdAt FROM site_reviews r LEFT JOIN products p ON p.id=r.product_id ORDER BY r.approved ASC,r.id DESC LIMIT 300').all()});
 });
 r.patch('/admin/reviews/:id',requireAdmin,(req,res)=>{
   const b=z.object({approved:z.boolean()}).strict().parse(req.body);
   const info=db.prepare('UPDATE site_reviews SET approved=? WHERE id=?').run(b.approved?1:0,Number(req.params.id));
   if(!info.changes)return res.status(404).json({error:'Отзыв не найден'});
   res.json({ok:true});
 });
 r.delete('/admin/reviews/:id',requireAdmin,(req,res)=>{
   db.prepare('DELETE FROM site_reviews WHERE id=?').run(Number(req.params.id));res.json({ok:true});
 });
 return r;
}
