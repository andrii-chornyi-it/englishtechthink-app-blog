import assert from 'node:assert/strict'
const site='https://englishteachthink.com'
async function get(path){
 const r=await fetch('http://127.0.0.1:8802'+path,{headers:{'user-agent':'Googlebot'}})
 assert.equal(r.status,200,path)
 return r.text()
}
const xml=await get('/sitemap.xml')
for(const p of ['/','/about','/blog','/contact','/posts/sample']){
 const html=await get(p)
 const tag=html.match(/<link\b[^>]*rel="canonical"[^>]*>/i)?.[0]
 assert.ok(tag,p+' missing canonical')
 assert.equal(new URL(tag.match(/href="([^"]+)"/)[1]).href,site+p,p)
 assert.ok(!html.includes('noindex'),p)
 assert.ok(xml.includes('<loc>'+site+p+'</loc>'),p)
}
assert.doesNotMatch(xml,/editor|draft|test-post|api\//)
assert.match(await get('/editor'),/name="robots" content="noindex, nofollow"/)
assert.ok((await get('/robots.txt')).includes('Sitemap: '+site+'/sitemap.xml'))
