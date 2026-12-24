import {rows} from '../../db'
export const dynamic='force-dynamic'
export async function GET(){
 await rows('SELECT slug,title,summary,body,published_at FROM ett_articles LIMIT 0')
 return Response.json({ok:true},{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
}
