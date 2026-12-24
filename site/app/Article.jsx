export default function Article({title,body}){
 return <article><h1>{title}</h1>{body.split(/\r?\n\s*\r?\n/).map((part,i)=>{
 if(part.startsWith('## '))return <h2 key={i}>{part.slice(3)}</h2>
 return <p className={part.startsWith('> ')?'summary body':'body'} key={i}>{part.replace(/^> /,'')}</p>
 })}</article>
}
