import {rows} from './db'
export const dynamic='force-dynamic'
export default async function sitemap(){
 const posts=await rows('SELECT slug FROM ett_articles WHERE published_at<=UTC_TIMESTAMP() ORDER BY slug')
 return ['/','/about','/blog','/contact',...posts.map(p=>'/posts/'+encodeURIComponent(p.slug))]
   .map(path=>({url:'https://englishteachthink.com'+path}))
}
