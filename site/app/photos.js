import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import sharp from 'sharp'
import {randomUUID} from 'node:crypto'
import {mkdir,readFile,writeFile,rm,statfs} from 'node:fs/promises'
import path from 'node:path'
import {Readable} from 'node:stream'
import {createWriteStream} from 'node:fs'
import {pipeline} from 'node:stream/promises'

const run=promisify(execFile)
async function metadata(folder,fields){
 const args=['credits.py',path.join(folder,'original')]
 if(fields)args.push(path.join(folder,'full.webp'),JSON.stringify(fields))
 const {stdout}=await run('/usr/bin/python3',args,{timeout:25000,maxBuffer:160000})
 return JSON.parse(stdout)
}
const root=process.env.ETT_MEDIA || '/srv/media/englishteachthink'
const cap=50*1024*1024
let busy=false
export function dir(id){
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('invalid id')
 return path.join(root,id)
}
export async function preview(photo){
 const bytes=await readFile(path.join(dir(photo.id),photo.widths[0]+'.webp'))
 const embedded=photo.embedded||await metadata(dir(photo.id)).catch(()=>({}))
 return {...photo,embedded,preview:'data:image/webp;base64,'+bytes.toString('base64')}
}
export async function upload(req,reply,error){
 if(busy)return error('Дождись завершения обработки.',429)
 if(!req.body||Number(req.headers.get('content-length'))>cap)return error('Максимальный размер 50 МБ.',413)
 busy=true
 const id=randomUUID(),folder=dir(id)
 try{
  await mkdir(folder,{mode:0o700})
  const disk=await statfs(folder)
  if(disk.bavail*disk.bsize<1024**3)throw Error('disk')
  let size=0
  const src=path.join(folder,'original')
  await pipeline(Readable.fromWeb(req.body),async function*(chunks){
   for await(const c of chunks){size+=c.length;if(size>cap)throw Error('limit');yield c}
  },createWriteStream(src,{mode:0o600,flags:'wx'}))
  sharp.concurrency(1)
  const open=()=>sharp(src,{limitInputPixels:100000000,failOn:'error'})
  const m=await open().metadata()
  if(!['jpeg','png'].includes(m.format)||Math.max(m.width,m.height)>16383||m.pages>1)throw Error('format')
  const {width,height}=await open().rotate().webp({quality:90,effort:3}).toFile(path.join(folder,'full.webp'))
  const widths=[640,1280,1920,2560].filter(w=>w<width)
  if(!widths.length)widths.push(width)
  for(const w of widths)await open().rotate().resize({width:w,withoutEnlargement:true}).webp({quality:83}).toFile(path.join(folder,w+'.webp'))
  const embedded=await metadata(folder).catch(()=>({unavailable:true}))
  const info={id,width,height,widths,size,format:m.format,embedded}
  await writeFile(path.join(folder,'info.json'),JSON.stringify(info))
  return reply(await preview(info),201)
 }catch(e){
  await rm(folder,{recursive:true,force:true})
  if(e.message==='limit')return error('Максимальный размер 50 МБ.',413)
  if(e.message==='disk'||e.code==='ENOSPC')return error('На сервере мало свободного места.',507)
  console.error('Cover processing failed',e.code||e.name)
  return error('Нужен JPEG или PNG до 100 Мп, не более 16 383 пикселей по каждой стороне.',422)
 }finally{busy=false}
}
export async function validate(p,publish){
 const info=JSON.parse(await readFile(path.join(dir(p.id),'info.json'),'utf8'))
 const fields={}
 for(const [key,n] of Object.entries({alt:300,caption:500,artist:140,stock:20,licensed:10,license:32})){
  const s=p[key]??''
  if(typeof s!=='string'||s.length>n)throw Error()
  fields[key]=s.trim()
 }
 if(!['Standard','Enhanced','Own'].includes(fields.license)||!/^\d*$/.test(fields.stock)||fields.licensed&&!/^\d{4}-\d\d-\d\d$/.test(fields.licensed))throw Error()
 if(publish&&(!fields.alt||(fields.license!=='Own'&&(!fields.stock||!fields.artist))))throw Error()
 const embedded=info.embedded||await metadata(dir(p.id))
 if(embedded.agency && fields.license==='Own')throw Error()
 if(embedded.stock && fields.stock!==embedded.stock)throw Error()
 const credit={artist:fields.artist,stock:fields.stock,copyright:embedded.copyright||'',agency:fields.license==='Own'?'':'Shutterstock',source:embedded.source||''}
 if(publish)await metadata(dir(p.id),credit)
 return {...info,...fields,embedded}
}
