import {rows} from './db'
export const dynamic='force-dynamic'
const site='https://englishteachthink.com'
export default async function sitemap(){
 const posts=await rows('SELECT slug,photo FROM ett_articles WHERE published_at<=UTC_TIMESTAMP() ORDER BY slug')
 return [...['/','/about','/blog','/contact'].map(path=>({url:site+path})),
 ...posts.map(({slug,photo})=>({url:site+'/posts/'+encodeURIComponent(slug),...(photo?{images:[site+'/photos/'+slug+'/'+photo.id+'-full.webp']}:{})}))]
}
