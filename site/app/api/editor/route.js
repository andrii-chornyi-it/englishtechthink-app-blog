import {NextResponse} from 'next/server'
import {readFileSync} from 'node:fs'
import {scrypt,randomBytes,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {upload,preview,validate} from '../../photos'
import {rows} from '../../db'

export const dynamic='force-dynamic'
const sessions=new Map(), failures=[]
const name='__Host-ett', ttl=8*3600
const cookie={httpOnly:true,secure:true,sameSite:'strict',path:'/'}
const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}})
const error=(message,status=400)=>reply({message},status)
const origins=['https://englishteachthink.com','https://www.englishteachthink.com']
const list=()=>rows('SELECT slug,title,published_at FROM ett_articles ORDER BY published_at IS NULL DESC,published_at DESC,title')

export async function POST(req){
 if(!origins.includes(req.headers.get('origin')))return error('Недопустимый запрос',403)
 const type=req.headers.get('content-type')||''
 if(type==='application/octet-stream'){
  if(!(sessions.get(req.cookies.get(name)?.value)>Date.now()))return error('Войди заново.',401)
  return upload(req,reply,error)
 }
 if(!type.startsWith('application/json'))return error('Неверный формат',415)
 const data=await req.json().catch(()=>null)
 if(!data || typeof data!=='object')return error('Нет данных')
 const {action,slug}=data
 const id=req.cookies.get(name)?.value
 const now=Date.now()
 for(const [key,until] of sessions)if(until<=now)sessions.delete(key)
 if(action==='login'){
  while(failures.length && failures[0]<now-600000)failures.shift()
  if(failures.length>=10)return error('Попробуй снова через 10 минут.',429)
  failures.push(now)
  const {password}=data
  if(typeof password!=='string'||password.length>128)return error('Проверь пароль.',401)
  const [salt,digest]=readFileSync(process.env.EDITOR_FILE,'utf8').trim().split(':')
  const hash=await promisify(scrypt)(password,Buffer.from(salt,'hex'),32,{N:32768,r:8,p:3,maxmem:67108864})
  if(!timingSafeEqual(hash,Buffer.from(digest,'hex')))return error('Проверь пароль.',401)
  failures.length=0
  const token=randomBytes(32).toString('hex')
  sessions.delete(id)
  sessions.set(token,now+ttl*1000)
  const res=reply(await list())
  res.cookies.set(name,token,{...cookie,maxAge:ttl})
  return res
 }
 if(action==='logout'){
  sessions.delete(id)
  const res=reply({})
  res.cookies.set(name,'',{...cookie,maxAge:0})
  return res
 }
 if(!sessions.has(id))return error('Войди в редактор.',401)
 if(action==='list')return reply(await list())
 if(typeof slug!=='string'||slug.length>160||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(slug))return error('Для адреса используй латиницу, цифры и дефисы.')
 if(action==='open'){
  const [item]=await rows('SELECT * FROM ett_articles WHERE slug=?',[slug])
  if(item?.photo)item.photo=await preview(item.photo)
  return item?reply(item):error('Статья не найдена',404)
 }
 const {title,summary,body,publish,create}=data
 if(action!=='save'||typeof publish!=='boolean'||typeof create!=='boolean'||[title,summary,body].some(s=>typeof s!=='string')||!title.trim()||title.length>255||summary.length>800||body.length>180000)return error('Проверь заголовок и длину текста.')
 if(publish&&(!summary.trim()||!body.trim()))return error('Для публикации заполни анонс и текст.')
 let photo=null
 if(data.photo){
  try{photo=JSON.stringify(await validate(data.photo,publish))}catch{return error('Для публикации заполни ALT, а для Shutterstock также имя автора и номер фотографии.')}
 }
 if(!create && !Object.hasOwn(data,'photo')){
  const [existing]=await rows('SELECT photo FROM ett_articles WHERE slug=?',[slug])
  if(existing?.photo)return error('Обнови редактор перед сохранением.',409)
 }
 try {
  if(create)await rows('INSERT INTO ett_articles (slug,title,summary,body,photo,published_at) VALUES (?,?,?,?,?,IF(?,UTC_TIMESTAMP(),NULL))',[slug,title.trim(),summary,body,photo,publish])
  else {
   const result=await rows('UPDATE ett_articles SET title=?,summary=?,body=?,photo=?,published_at=IF(?,COALESCE(published_at,UTC_TIMESTAMP()),NULL) WHERE slug=?',[title.trim(),summary,body,photo,publish,slug])
   if(!result.affectedRows)return error('Статья не найдена.',404)
  }
 } catch(e){
  if(e.code==='ER_DUP_ENTRY')return error('Этот адрес уже занят. Измени адрес.',409)
  throw e
 }
 return reply(await list())
}
