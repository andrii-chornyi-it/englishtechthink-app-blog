export const metadata={alternates:{canonical:'/'}}
import Link from 'next/link'
import List from './List'
export const dynamic='force-dynamic'
export default function Home(){
 return <>
 <h1>Научись думать на английском языке</h1>
 <section className="hero">
 <img src="/london-panorama.jpg" alt="Панорама Лондона" fetchPriority="high"/>
 <div><h2>Не «переводить как…», а «понимать»</h2>
 <p>Английский язык изучается не как «аналог» русского языка, а как «устройство» для создания картинок в воображении слушающего тебя человека. Такой подход (смещение смысла такого явления как «иностранный язык») порождает устранение «паразитирования» изучаемого английского языка на русском языке.</p>
 <Link className="button" href="/about">Читать о методике →</Link></div>
 </section>
 <h2>Статьи</h2><List/>
 </>
}
