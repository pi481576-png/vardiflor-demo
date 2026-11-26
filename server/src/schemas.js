import { z } from 'zod';
import { MAX_LINES, MAX_QTY, SLOTS } from './pricing.js';

export const itemsSchema = z
  .array(
    z.object({
      productId: z.number().int().positive(),
      size: z.enum(['s', 'm', 'l']).default('s'),
      qty: z.number().int().min(1, 'Количество от 1').max(MAX_QTY, `Не более ${MAX_QTY} шт. одной позиции`),
      addons: z.array(z.string().max(20)).max(10).default([]),
      addonCounts: z.record(z.string().max(20), z.number().int().min(1).max(MAX_QTY)).optional(),
    }).strict(),
  )
  .min(1, 'Корзина пуста')
  .max(MAX_LINES, 'Слишком много позиций');

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Проверьте номер телефона')
  .refine((v) => v.replace(/\D/g, '').length >= 9, 'Проверьте номер телефона');

const text = (max) => z.string().trim().max(max, `Не более ${max} символов`);

export const orderSchema = z.object({
  items: itemsSchema,
  customerName: z.string().trim().min(2, 'Укажите ваше имя').max(60),
  customerPhone: phone,
  recipientName: z.string().trim().min(2, 'Укажите имя получателя').max(60),
  recipientPhone: phone.optional().or(z.literal('').transform(() => undefined)),
  address: z.string().trim().max(200).default(''),
  fulfillment: z.enum(['delivery', 'pickup']).default('delivery'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Выберите дату'),
  slot: z.enum(SLOTS.map((s) => s.id), { message: 'Выберите время доставки' }),
  storeId: z.string().min(1, 'Выберите магазин').max(30),
  paymentMethod: z.enum(['cash','card-on-delivery','erip']).default('cash'),
  comment: text(300).optional(),
  cardText: text(300).optional(),
  anonymous: z.boolean().default(false),
  offerAccepted: z.literal(true, { errorMap: () => ({message:'Подтвердите согласие с публичной офертой'}) }),
  promo: z.string().trim().max(30).optional(),
}).strict();
