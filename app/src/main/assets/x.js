const head2=t=>el('h3',t);
const act=(label,fn,cls)=>el('button',label,async()=>{try{await fn()}catch(e){alert(e.message)}},cls);
const link=(label,u)=>el('button',label,()=>location.href=u,'row');
const post=(p,body,method='POST')=>gh(p,{method,body:body&&JSON.stringify(body)});
const open2=(label,fn)=>el('button',label,()=>show(fn),'row');
const saved=(k,d)=>JSON.parse(localStorage[k]||d);

async function more(){title('More');
  head2('Create');open2('✨ New project from an idea',newProject);open2('💬 AI chat',chat);
  head2('Manage');open2('⭐ Pinned repositories',pinned);open2('🔔 GitHub notifications',inbox);open2('🩺 Site health check',health);
  head2('Utilities');open2('📝 Notes and snippets',notes)}

async function repoTools(r){const R='/repos/'+r.full_name,br=r.default_branch;title(r.name+' tools');
  head2('Collaborate');
  open2('Issues',async function issues(){title('Issues');const t=field('New issue title'),b=field('Details','','textarea');
    act('Create issue',async()=>{await post(R+'/issues',{title:t.value,body:b.value});alert('Created')},'go');
    for(const i of await gh(R+'/issues?per_page=30'))if(!i.pull_request)link(`#${i.number} ${i.title}`,i.html_url)});
  open2('Pull requests',async()=>{title('Pull requests');for(const p of await gh(R+'/pulls')){link(`#${p.number} ${p.title}`,p.html_url);
    act('Merge #'+p.number,async()=>{if(confirm('Merge #'+p.number+'?')){await post(`${R}/pulls/${p.number}/merge`,{},'PUT');alert('Merged')}})}});
  head2('Code');
  open2('Commit history',async()=>{title('Commits');for(const c of await gh(R+'/commits?per_page=30'))link(c.commit.message.split('\n')[0],c.html_url)});
  open2('Branches',async()=>{title('Branches');const n=field('New branch name');
    act('Create from '+br,async()=>{const h=await gh(`${R}/git/ref/heads/${br}`);await post(R+'/git/refs',{ref:'refs/heads/'+n.value,sha:h.object.sha});alert('Created')},'go');
    for(const b of await gh(R+'/branches?per_page=50'))el('div',b.name,null,'row')});
  open2('Search code',async()=>{title('Search code');const q=field('Word to find');
    act('Search',async()=>{for(const f of (await gh(`/search/code?q=${encodeURIComponent(q.value+' repo:'+r.full_name)}`)).items)open2(f.path,()=>file(r,f.path))},'go')});
  open2('New or delete file',async()=>{title('Files');const p=field('File path'),u=()=>`${R}/contents/${p.value.split('/').map(encodeURIComponent).join('/')}`;
    act('Create empty file',async()=>{await post(u(),{message:'Create '+p.value,content:''},'PUT');show(()=>file(r,p.value))},'go');
    act('Delete this file',async()=>{if(!confirm('Delete '+p.value+'?'))return;const f=await gh(u());await post(u(),{message:'Delete '+p.value,sha:f.sha},'DELETE');alert('Deleted')})});
  head2('Ship');
  act('🚀 One tap live on Vercel',async()=>{if(!confirm('Create a Vercel project and deploy '+r.name+'?'))return;
    const v=(u,b)=>api('https://api.vercel.com'+u,'vercel',{method:'POST',body:JSON.stringify(b)}),name=r.name.toLowerCase().replace(/[^a-z0-9._-]/g,'-');
    await v('/v11/projects',{name,gitRepository:{type:'github',repo:r.full_name}}).catch(e=>{if(!e.message.startsWith('409'))throw e});
    await v('/v13/deployments',{name,target:'production',gitSource:{type:'github',repoId:r.id,ref:br}});alert('Deploy started')},'go');
  open2('Run a workflow',async()=>{title('Workflows');for(const w of (await gh(R+'/actions/workflows')).workflows)act('▶ '+w.name,async()=>{if(confirm('Run '+w.name+'?')){await post(`${R}/actions/workflows/${w.id}/dispatches`,{ref:br});alert('Started')}})});
  open2('Releases',async()=>{title('Releases');for(const x of await gh(R+'/releases'))link(x.name||x.tag_name,x.html_url)});
  head2('Repository');
  act('📌 Pin',()=>{const p=saved('pins','[]').filter(x=>x.full_name!=r.full_name);p.push(r);localStorage.pins=JSON.stringify(p);alert('Pinned')});
  act('⭐ Star',async()=>{await post('/user/starred/'+r.full_name,null,'PUT');alert('Starred')});
  link('Download ZIP',`${r.html_url}/archive/refs/heads/${br}.zip`);
  act('Copy link',()=>prompt('Repository link',r.html_url))}

async function pinned(){title('Pinned');for(const r of saved('pins','[]'))open2(r.full_name,()=>files(r,''))}
async function inbox(){title('Notifications');for(const n of await gh('/notifications'))el('div',`${n.repository.name}: ${n.subject.title}`,null,'row')}
async function health(){title('Site health');const u=field('https://your-site.com',localStorage.site);
  act('Check now',async()=>{localStorage.site=u.value;const t=Date.now(),x=await fetch(u.value,{cache:'no-store'});el('div',`${x.ok?'✅':'❌'} ${x.status}, ${Date.now()-t} ms`,null,'row')},'go')}
async function notes(){title('Notes');const t=field('Write notes or snippets (no passwords)',localStorage.notes,'textarea');t.className='code';t.oninput=()=>localStorage.notes=t.value}
async function chat(){title('AI chat');let h=saved('chat','[]');const box=el('div'),q=field('Ask anything about code','','textarea');
  const bubble=m=>{const d=document.createElement('div');d.className='row';d.style.whiteSpace='pre-wrap';d.textContent=m;box.append(d);return d};h.forEach(bubble);
  act('Send',async()=>{const m='You: '+q.value;bubble(m);q.value='';const d=bubble('…');
    const out=await ai([...h.slice(-8),m,'AI:'].join('\n'),t=>d.textContent='AI: '+t);h.push(m,'AI: '+out);localStorage.chat=JSON.stringify(h.slice(-30))},'go');
  act('Clear chat',()=>{h=[];localStorage.removeItem('chat');box.textContent=''})}
async function newProject(){title('New project');const n=field('Repository name'),i=field('Describe your website','','textarea'),o=el('pre'),f=el('iframe');f.setAttribute('sandbox','allow-scripts');
  act('Build it',async()=>{if(!n.value||!i.value||!confirm('Create private repo '+n.value+'?'))return;
    const code=(await ai('Return ONLY one complete index.html, no markdown fences, for: '+i.value,t=>o.textContent=t)).replace(/^```\w*\n|\n```\s*$/g,'');f.srcdoc=code;
    const r=await post('/user/repos',{name:n.value,private:true,auto_init:true});await post(`/repos/${r.full_name}/contents/index.html`,{message:'First version',content:enc(code)},'PUT');open2('Open '+r.name,()=>files(r,''))},'go')}
async function tables(p){const o=el('pre'),q=sql=>api(`https://api.supabase.com/v1/projects/${p.id}/database/query`,'supabase',{method:'POST',body:JSON.stringify({query:sql})});
  for(const t of await q("select table_name n from information_schema.tables where table_schema='public'"))act('Table: '+t.n,async()=>o.textContent=JSON.stringify(await q(`select * from public."${t.n.replace(/"/g,'""')}" limit 20`),null,2));$('m').append(o)}
