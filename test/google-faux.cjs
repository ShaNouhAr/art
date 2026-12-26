// Faux Google pour les tests : l'e-mail choisi est dans la variable du module.
const http=require('http'),url=require('url');const G={email:'invite@test.fr',refuse:false};
G.srv=http.createServer((q,r)=>{const u=new url.URL(q.url,'http://x'),p=u.searchParams;
 if(u.pathname==='/auth'){const b=new url.URL(p.get('redirect_uri'));b.searchParams.set('state',p.get('state'));if(G.refuse)b.searchParams.set('error','access_denied');else b.searchParams.set('code',p.get('nonce'));r.writeHead(302,{location:b.href});return r.end()}
 let c='';q.on('data',d=>c+=d);q.on('end',()=>{const f=new url.URLSearchParams(c),e=o=>Buffer.from(JSON.stringify(o)).toString('base64url');r.writeHead(200,{'content-type':'application/json'});r.end(JSON.stringify({id_token:e({})+'.'+e({iss:'https://accounts.google.com',aud:f.get('client_id'),exp:Date.now()/1e3+600|0,nonce:f.get('code'),email:G.email,email_verified:true})+'.x'}))})}).listen(4191,'0.0.0.0');
module.exports=G;
