import Cover from './Cover'
export default function Article({title,body,slug,photo}){
 return <article><h1>{title}</h1><Cover photo={photo} slug={slug}/>{body.split(/\r?\n\s*\r?\n/).map((part,i)=>{
 if(part.startsWith('## '))return <h2 key={i}>{part.slice(3)}</h2>
 return <p className={part.startsWith('> ')?'summary body':'body'} key={i}>{part.replace(/^> /,'')}</p>
 })}</article>
}
