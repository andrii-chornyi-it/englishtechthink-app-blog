import Article from '../../Article'
import {cache} from 'react'
import {notFound,redirect} from 'next/navigation'
import {rows} from '../../db'
export const dynamic='force-dynamic'
const find=cache(async slug=>{
 const [post]=await rows('SELECT slug,title,summary,body FROM ett_articles WHERE slug=? AND published_at<=UTC_TIMESTAMP()',[slug])
 if(!post && slug==='ne-perevodit-kak-a-ponimat')redirect('/about')
 if(!post)notFound()
 return post
})
export async function generateMetadata({params}){
 const post=await find((await params).slug)
 return {title:post.title,description:post.summary,alternates:{canonical:'/posts/'+encodeURIComponent(post.slug)}}
}
export default async function Post({params}){
 const post=await find((await params).slug)
 return <Article {...post}/>
}
