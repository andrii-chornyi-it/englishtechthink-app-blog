'use client'
import {useEffect,useState} from 'react'
import Article from '../Article'

const blank={photo:null,title:'',body:'',summary:'',slug:''}
const alphabet='а б в г д е ё ж з и й к л м н о п р с т у ф х ц ч ш щ ъ ы ь э ю я'.split(' ')
const translit='a b v g d e yo zh z i y k l m n o p r s t u f kh ts ch sh shch _ y _ e yu ya'.split(' ')
function address(s){return s.toLowerCase().replace(/[а-яё]/g,c=>translit[alphabet.indexOf(c)]).replace(/[^a-z0-9]+/g,'-').slice(0,150).replace(/^-|-$/g,'')}

export default function Editor(){
 const [items,setItems]=useState(null), [form,set]=useState(blank), [fresh,reset]=useState(true)
 const [busy,lock]=useState(false),[dirty,mark]=useState(false),[msg,say]=useState(''),[preview,show]=useState(false)
 const [custom,manual]=useState(false)
 useEffect(()=>{call({action:'list'},setItems)},[])
 useEffect(()=>{
  if(!dirty)return
  const stop=e=>{e.preventDefault();e.returnValue=true}
  window.addEventListener('beforeunload',stop)
  return ()=>window.removeEventListener('beforeunload',stop)
 },[dirty])
 async function call(data,done){
  if(busy)return
  lock(true); say('')
  try{
   const r=await fetch('/api/editor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   const result=await r.json()
   if(!r.ok){
    if(r.status===401)setItems(null)
    if(data.action!=='list')say(result.message)
    return
   }
   done(result)
  }catch{say('Не удалось связаться с сервером. Проверь соединение и повтори попытку.')}
  finally{lock(false)}
 }
 const leave=()=>!dirty||confirm('Оставить несохранённые изменения и перейти дальше?')
 function edit(post){set(post||blank);reset(!post);manual(false);show(false);mark(false);say('')}
 function change(key,value){
  mark(true);say('')
  if(key==='slug')manual(true)
  set({...form,[key]:value,...(key==='title'&&fresh&&!custom?{slug:address(value)}:{})})
 }
 const [uploading,processing]=useState(false)
 function photoField(key,value){change('photo',{...form.photo,[key]:value})}
 async function upload(f){
  if(f.size>50*1024*1024)return say('Файл больше 50 МБ.')
  lock(true);processing(true);say('')
  try{
   const r=await fetch('/api/editor',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f})
   if(r.status===401)setItems(null)
   if(r.status===413)return say('Максимальный размер файла 50 МБ.')
   const photo=await r.json()
   if(!r.ok)return say(photo.message)
   const meta=photo.embedded||{}
   change('photo',{...photo,license:meta.verifiedLicense||'Standard',stock:meta.conflict?'':meta.stock||f.name.match(/shutterstock[_-]?(\d+)/i)?.[1]||'',artist:meta.artist||'',alt:'',caption:'',licensed:meta.licensed||''})
  }catch{say('Не удалось загрузить фото. Проверь соединение и повтори попытку.')}
  finally{processing(false);lock(false)}
 }
 function save(publish){
  if(publish&&!confirm('Опубликовать эту версию для всех читателей?'))return
  if(!publish&&form.published_at&&!confirm('Убрать статью с сайта и сохранить как черновик?'))return
  call({...form,photo:form.photo?{...form.photo,preview:undefined}:null,action:'save',publish,create:fresh},result=>{
   setItems(result);reset(false);mark(false)
   set({...form,published_at:publish?true:null});say(publish?'Статья опубликована.':'Черновик сохранён.')
  })
 }
 if(!items)return <form className="studio login" onSubmit={e=>{e.preventDefault();call({action:'login',password:e.currentTarget.password.value},setItems)}}>
 <h2>Редактор блога</h2><label>Пароль<input required name="password" type="password" autoComplete="current-password"/></label>
 <button disabled={busy}>Войти</button><p role="status">{msg}</p></form>
 return <div className="studio">
 <div className="tools"><h2>Мои статьи</h2><button disabled={busy} onClick={()=>leave()&&edit()}>Новая статья</button>
 <button disabled={busy} onClick={()=>leave()&&call({action:'logout'},()=>{edit();setItems(null)})}>Выйти</button></div>
 <div className="desk"><aside>{items.length===0?'Здесь появятся твои статьи.':items.map(i=><button key={i.slug} disabled={busy} onClick={()=>leave()&&call({action:'open',slug:i.slug},edit)}><small>{i.published_at?'На сайте':'Черновик'}</small>{i.title}</button>)}</aside>
 <fieldset disabled={busy}><button onClick={()=>show(!preview)}>{preview?'Вернуться к тексту':'Предпросмотр'}</button>
 {preview?<Article {...form}/>:<>
 <label>Заголовок<input maxLength={255} value={form.title} onChange={e=>change('title',e.target.value)}/></label>
 <label>Адрес после /posts/<input disabled={!fresh} maxLength={160} value={form.slug} onChange={e=>change('slug',e.target.value)}/></label>
 <label>Анонс для главной<textarea rows={3} maxLength={800} value={form.summary} onChange={e=>change('summary',e.target.value)}/></label>
 <section className="photoform">
 <strong>Обложка статьи</strong>
 <small>JPEG или PNG до 50 МБ и 100 Мп. Загрузи фото и сохрани статью.</small>
 <input aria-label="Выбрать обложку" type="file" accept="image/jpeg,image/png" onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)upload(f)}}/>
 {uploading&&<p role="status">Готовим WebP и копии для разных экранов…</p>}
 {form.photo&&<>
 <img className="sample" src={form.photo.preview} alt={form.photo.alt}/>
 <small>{form.photo.width} × {form.photo.height} · {(form.photo.size/1048576).toFixed(1)} МБ</small>
 <details><summary>Данные оригинала</summary>
 {form.photo.embedded?.unavailable&&<p>Метаданные прочитать не удалось.</p>}
 {form.photo.embedded?.conflict&&<p>Номера в файле различаются. Сверь номер в каталоге.</p>}
 {['copyright','description','created','source','terms','keywords'].map((k,i)=>{
 const v=form.photo.embedded?.[k]
 return v?.length?<p key={k} style={{overflowWrap:'anywhere'}}><b>{['Права','Описание','Дата создания','Источник','Лицензирование','Ключевые слова'][i]}</b> {Array.isArray(v)?v.join(', '):v}</p>:null})}
 </details>
 <label>Источник<select value={form.photo.license} onChange={e=>photoField('license',e.target.value)}>
 <option value="Standard">Shutterstock Standard</option><option value="Enhanced">Shutterstock Enhanced</option><option disabled={!!form.photo.embedded?.agency} value="Own">Моя фотография</option>
 </select></label>
 {form.photo.license!=='Own'&&<>
 <label>Номер фото Shutterstock<input readOnly={!!form.photo.embedded?.stock} inputMode="numeric" maxLength={20} value={form.photo.stock} onChange={e=>photoField('stock',e.target.value)}/></label>
 <label>Дата лицензии, если известна<input type="date" value={form.photo.licensed} onChange={e=>photoField('licensed',e.target.value)}/></label></>}
 <label>Автор фотографии<input maxLength={140} value={form.photo.artist} onChange={e=>photoField('artist',e.target.value)}/></label>
 <label>ALT — что изображено на фото<input maxLength={300} value={form.photo.alt} onChange={e=>photoField('alt',e.target.value)}/></label>
 <label>Подпись под фото, по желанию<input maxLength={500} value={form.photo.caption} onChange={e=>photoField('caption',e.target.value)}/></label>
 <button onClick={()=>change('photo',null)}>Убрать обложку из статьи</button>
 </>}
 </section>
 <label>Текст статьи<small>Оставляй пустую строку между абзацами. Начни абзац с «## » для подзаголовка или «&gt; » для примера.</small>
 <textarea rows={15} maxLength={180000} value={form.body} onChange={e=>change('body',e.target.value)}/></label></>}
 <div className="tools"><button onClick={()=>save(false)}>{form.published_at?'Снять с публикации':'Сохранить черновик'}</button>
 <button className="publish" onClick={()=>save(true)}>{form.published_at?'Обновить на сайте':'Опубликовать'}</button>
 {form.published_at&&<a href={'/posts/'+form.slug} target="_blank" rel="noopener">Открыть статью ↗</a>}</div>
 <p role="status">{busy?'Подожди…':msg||(dirty?'Есть несохранённые изменения':'')}</p>
 </fieldset></div></div>
}
