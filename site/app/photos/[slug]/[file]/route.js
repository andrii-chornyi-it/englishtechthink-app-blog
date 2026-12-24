import {rows} from '../../../db'
import {dir} from '../../../photos'
import {createReadStream} from 'node:fs'
import {stat} from 'node:fs/promises'
import {Readable} from 'node:stream'
export const dynamic='force-dynamic'
export async function GET(req,{params}){
 const {slug,file}=await params
 const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}})
 if(!/^[a-z0-9-]{1,160}$/.test(slug))return missing()
 const [row]=await rows('SELECT photo FROM ett_articles WHERE slug=? AND published_at<=UTC_TIMESTAMP()',[slug])
 const p=row?.photo
 if(!p||![...p.widths,'full'].some(w=>file===p.id+'-'+w+'.webp'))return missing()
 const src=dir(p.id)+'/'+file.slice(p.id.length+1)
 const meta=await stat(src).catch(()=>null)
 if(!meta)return missing()
 return new Response(Readable.toWeb(createReadStream(src)),{headers:{'Content-Type':'image/webp','Content-Length':String(meta.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
