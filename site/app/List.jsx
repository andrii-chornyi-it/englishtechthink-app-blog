import Cover from './Cover'
import Link from 'next/link'
import {rows} from './db'
export default async function List({all=false}){
 const posts=await rows('SELECT slug,title,summary,photo FROM ett_articles WHERE published_at<=UTC_TIMESTAMP() ORDER BY published_at DESC'+(all?'':' LIMIT 4'))
 return <section className="list">
 {posts.map(p=><Link className="entry" key={p.slug} href={'/posts/'+encodeURIComponent(p.slug)}><Cover photo={p.photo} slug={p.slug} small/><h3>{p.title}</h3><p>{p.summary}</p></Link>)}
 <Link className="entry" href="/about"><h3>Как устроена методика English Teach Think</h3><p>Почему слово table должно вызывать в воображении образ стола? О том, как научиться понимать английскую речь без промежуточного перевода.</p></Link>
 </section>
}
