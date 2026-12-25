export default function Cover({photo:p,slug,small=false}){
 if(!p)return null
 const url=w=>'/photos/'+slug+'/'+p.id+'-'+w+'.webp'
 const credit=p.artist+(p.license==='Own'?'':' / Shutterstock.com')
 const schema={'@context':'https://schema.org','@type':'ImageObject',contentUrl:'https://englishteachthink.com'+url('full'),width:p.width,height:p.height,caption:p.caption||p.alt,creditText:credit||undefined,copyrightNotice:p.embedded?.copyright||undefined,
 identifier:p.stock||undefined,acquireLicensePage:p.embedded?.source||undefined,license:p.embedded?.terms||undefined,...(p.artist?{creator:{'@type':'Person',name:p.artist}}:{})}
 return <figure className="cover">
 <img src={p.preview||url('full')} srcSet={p.preview?undefined:p.widths.map(w=>url(w)+' '+w+'w').join(', ')} sizes={small?'(max-width:740px) 88vw, 260px':'(max-width:865px) 88vw, 760px'} width={p.width} height={p.height} alt={p.alt} loading={small?'lazy':'eager'}/>
 <figcaption>{!small&&p.caption&&<span>{p.caption}</span>}{p.artist&&<small>{credit}</small>}</figcaption>
 {!small&&!p.preview&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>}
 </figure>
}
