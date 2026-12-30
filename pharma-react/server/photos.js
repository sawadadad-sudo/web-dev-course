import sharp from 'sharp';
import {randomUUID} from 'node:crypto';
import {query} from './db.js';

export const productPhoto="CASE WHEN photo_key IS NULL THEN img ELSE '/api/photo/product/'||photo_key END AS img";
export const userFields="name,phone,COALESCE(nickname,'Покупатель '||id) AS nickname,'/api/photo/avatar/'||photo_key AS avatar";

// Оставить текущее фото при отсутствии параметра. null удаляет замену.
export async function picture(value,avatar=false){
  if(value===undefined||value===null)return [null,null,value!==undefined];
  const prefix=typeof value==='string' && value.match(/^data:image\/(png|jpeg|webp);base64,/);
  if(!prefix)throw new Error('Выберите PNG, JPEG или WebP');
  const bytes=Buffer.from(value.slice(prefix[0].length),'base64');
  if(bytes.length>20*1024*1024)throw new Error('Размер файла превышает 20 МБ');
  const img=sharp(bytes,{limitInputPixels:120_000_000,failOn:'error'});
  let meta;
  try {
    meta=await img.metadata();
  } catch (err) {
    if(/pixel limit/i.test(err.message))throw new Error('Разрешение больше 120 Мп. Уменьшите ширину или высоту фото.');
    throw new Error('Не удалось прочитать изображение. Сохраните его заново в JPG, PNG или WebP.');
  }
  if(!['png','jpeg','webp'].includes(meta.format))throw new Error('Нужен файл JPG, PNG или WebP. Изменения расширения недостаточно.');
  if(meta.pages>1)throw new Error('Анимация не поддерживается. Выберите статичное фото.');
  try {
    const size=avatar?320:1000;
    const photo=await img.rotate().resize(size,size,{fit:avatar?'cover':'inside',withoutEnlargement:!avatar}).webp({quality:86}).toBuffer();
    return [photo,randomUUID(),true];
  } catch {
    throw new Error('Не удалось обработать фото. Попробуйте сохранить его в JPG и загрузить снова.');
  }
}
export async function servePhoto(req,res){
  const {kind,key}=req.params;
  if(!['avatar','product'].includes(kind)||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(key))return res.sendStatus(404);
  const [row]=await query(kind==='avatar'?'SELECT photo FROM users WHERE photo_key=$1':'SELECT photo FROM products WHERE photo_key=$1',[key]);
  if(!row?.photo)return res.sendStatus(404);
  res.set('Cache-Control',kind==='avatar'?'no-store':'public,max-age=86400').type('image/webp').send(row.photo);
}
