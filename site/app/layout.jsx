import './style.css'
import Link from 'next/link'
export const metadata={
 metadataBase:new URL('https://englishteachthink.com'),
 title:{default:'English Teach Think — Научись думать на английском языке',template:'%s | English Teach Think'},
 description:'Как понимать английскую речь и выражать свои мысли на английском. Статьи и видеоуроки English Teach Think.',
 robots:{index:false,follow:true}
}
export default function Layout({children}){
 return <html lang="ru"><body>
 <header><Link href="/" aria-label="English Teach Think"><img src="/english.svg" alt="English Teach Think" width="370" height="24"/></Link>
 <nav><Link href="/">Главная</Link><Link href="/about">Методика</Link><Link href="/blog">Блог</Link><Link href="/contact">Контакты</Link></nav></header>
 <main>{children}</main>
 <footer><span>English Teach Think</span><a href="https://www.youtube.com/@englishteachthink">Видеоуроки на YouTube ↗</a></footer>
 </body></html>
}
