'use strict'
const $=s=>document.querySelector(s)
const icons={
 heart:'M20.5 5.5C18 3 14.3 3.5 12 6.4 9.7 3.5 6 3 3.5 5.5 0 9 2.4 14 12 21c9.6-7 12-12 8.5-15.5Z',
 book:'M12 6C9 4 5 4 2 4v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3 0-7 0-10 2v14',
 wave:'M3 11v3m4.5-8v13M12 2v20m4.5-16v12M21 9v6',
 undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',
 skip:'M5 5v14l11-7zM20 5v14',
 close:'M5 5l14 14m0-14L5 19',
 rotate:'M2 12c0-6 20-6 20 0s-20 6-20 0M12 2v4m0 12v4',
 trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
 save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 reset:'M4 4v6h6M4 10a8.6 8.6 0 1 1 1 7',
 cube:'M12 2 2.5 7v10l9.5 5 9.5-5V7L12 2zm0 20V12l9.5-5M12 12 2.5 7'
}
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'}
document.querySelectorAll('i[data-i]').forEach(n=>n.innerHTML=icon(n.dataset.i))
const {axes,ends,colors}=Clay
const panel=$('#panel'),stage=$('#stage')
const shade=i=>'rgb('+colors[i][1].join(',')+')'
const eq=(a,b)=>a.join()===b.join()
const letter=i=>'AB'[i]
const key='clayform.session.2'
let local=true,views=[],thumbs=[],timer,model,pair,mode,edited,progress,trial
function fresh(){return {log:[],focus:null,seed:Math.floor(Math.random()*4294967296),test:null,custom:null,saved:[]}}
let S=fresh()
try{const old=JSON.parse(localStorage.getItem(key));if(old&&Array.isArray(old.log))S=old}catch{local=false}
function save(){
 try{localStorage.setItem(key,JSON.stringify(S))}catch{local=false}
 $('#num').textContent=S.saved.length
}
function note(message){
 $('#status').textContent=message;$('#status').classList.add('show')
 clearTimeout(timer);timer=setTimeout(()=>$('#status').classList.remove('show'),2100)
}
function popup(title,html){
 thumbs.forEach(v=>v.release());thumbs=[]
 $('#body').innerHTML='<div class="between"><h2 id="modalName">'+title+'</h2><button class="x" data-do="close" aria-label="Close">'+icon('close')+'</button></div>'+html
 if(!panel.open)panel.showModal()
 panel.scrollTop=0;$('.x').focus()
}
panel.onclose=()=>{thumbs.forEach(t=>t.release());thumbs=[]}
panel.addEventListener('click',e=>{if(e.target===panel)panel.close()})
function download(name,data,type){
 const url=URL.createObjectURL(new Blob([data],{type}))
 const a=document.createElement('a');a.href=url;a.download=name
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function title(f){
 const family=f[0]<.3?0:f[0]>.69?2:1,kind=f[4]>.58?2:f[1]>.5?1:0
 return [['Pebble','Cove','Dune'],['Petal','Reed','Sola'],['Lumen','Column','Spire']][family][kind]
}
function meta(f){return '<div class="meta"><span class="chip" style="--color:'+shade(f[5])+'"></span>'+colors[f[5]][0]+'</div>'}
function savedIndex(f){return S.saved.findIndex(v=>eq(v,f))}
function syncHearts(){
 document.querySelectorAll('.fav').forEach(b=>{
  const n=+b.dataset.n,on=savedIndex(pair[n])>=0
  b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on)
  b.setAttribute('aria-label',(on?'Unsave ':'Save ')+title(pair[n])+' '+letter(n))
 })
}
function tile(f,i){
 const end=mode==='edit'
 return '<section class="tile"><div class="key">'+icon('cube')+'</div><button class="fav" data-do="fav" data-n="'+i+'">'+icon('heart')+'</button>'+
 '<div class="scene"><canvas tabindex="0" aria-label="'+title(f)+' in '+colors[f[5]][0]+'. Drag or use left and right keys to rotate."></canvas></div>'+
 '<div class="caption"><div class="name"><h2>'+title(f)+'</h2>'+meta(f)+'</div>'+
 (end?'<button class="primary" data-do="obj">'+icon('save')+'Export OBJ</button>':'<button class="primary" data-do="vote" data-n="'+i+'" aria-label="Choose '+letter(i)+'">Choose <kbd>'+letter(i)+'</kbd></button>')+'</div></section>'
}
function intro(h,p){return '<div class="intro"><h1>'+h+'</h1><p>'+p+'</p></div>'}
function stepSeed(){return (S.seed+Math.imul(S.log.length,1013904223))>>>0}
function render(){
 views.forEach(v=>v.release());views=[]
 model=Clay.fit(S.log)
 progress=S.log.filter(t=>t.vote!==null).length
 const proposal=model.summary().form
 mode=progress<8?'teach':S.test===null?'check':'edit'
 if(mode==='teach')pair=S.focus!=null?Clay.isolate(model,S.focus,stepSeed()):S.log.length===0?Clay.first:model.next(stepSeed())
 if(mode==='check'){
  const r=Clay.rng(S.seed^9217613),foil=Clay.randomForm(r)
  foil[5]=proposal[5]
  trial=r()<.5?0:1;pair=trial===0?[proposal,foil]:[foil,proposal]
 }
 if(mode==='edit'){
  edited=(S.custom||proposal).slice();pair=[edited]
  const line=S.test.skip?'You skipped the blind comparison.':S.test.vote===S.test.trial?'You picked the model’s suggestion in the blind comparison.':'You picked the random alternative. Try correcting the model’s suggestion.'
  stage.innerHTML=intro('Your personal form',line)+'<div class="result swap">'+tile(edited,0)+editor()+'</div>'+
    '<div class="actions"><button data-do="model">'+icon('wave')+'View model</button><button data-do="restart">'+icon('reset')+'New session</button></div>'
 }else{
  const checking=mode==='check'
  const head=checking?intro('Which would you keep?','A blind check. One shape is personalised and one is random. Both use the same colour.'):intro('Which form do you prefer?',S.focus!=null?'Only the '+[...axes,'Finish'][S.focus].toLowerCase()+' changes in this pair.':'Pick a vessel from each of eight pairs to teach the model your taste.')
  const segments=Array.from({length:8},(_,j)=>'<span class="'+(j<progress?'done':j===progress?'next':'')+'"></span>').join('')
  const designAction = checking ? '' : '<button type="button" class="designLink" data-design>Describe a form</button>'
  stage.innerHTML=head.replace('</div>',designAction+'</div>')+'<div class="gallery swap">'+pair.map(tile).join('')+'</div>'+
    '<div class="actions"><button data-do="undo" '+(!S.log.length?'disabled':'')+'>'+icon('undo')+'Undo</button>'+
    '<div class="progress"><div class="dash">'+segments+'</div><span aria-live="polite">'+(checking?'Blind check':'Choice '+(progress+1)+' of 8')+'</span></div>'+
    '<button data-do="skip">'+icon('skip')+'Skip'+(checking?'':' pair')+'</button></div>'+
    (progress&&!checking?'<button class="live" data-do="model">'+icon('wave')+insight()+' <strong>View model</strong></button>':'<div class="notes">'+icon('rotate')+'Drag a vessel to rotate it</div>')
 }
 stage.querySelectorAll('canvas').forEach((el,i)=>{
  const v=Pottery.mount(el,pair[i]);views.push(v)
  el.onclick=()=>{if(mode!=='edit'&&!v.moved())choose(i)}
 })
 syncHearts();save()
}
function insight(){
 const f=model.summary().form
 const i=f.slice(0,5).map((v,j)=>[j,Math.abs(v-.5)]).sort((a,b)=>b[1]-a[1])[0][0]
 return 'Current lean · '+[['wider bodies','taller bodies'],['lower shoulders','higher shoulders'],['narrower openings','wider openings'],['softer fluting','finer fluting'],['straighter ribs','more twist']][i][+(f[i]>.5)]
}
function choose(vote){
 if(panel.open||mode==='edit')return
 if(mode==='check'){
  S.test={vote,trial,pair,skip:vote===null}
 }else{
  S.log.push({vote,pair,focus:S.focus,info:model.info(pair)});S.focus=null
 }
 render()
 if(vote===null&&mode==='teach')note('Skipped without training')
}
function editor(){
 return '<section class="editor"><div class="between"><h2>Refine your design</h2><button data-do="restore">'+icon('reset')+'Reset</button></div>'+
  '<p>Adjust the suggestion by hand. Your choices stay intact.</p>'+
  '<button class="outlined" type="button" data-design>Describe a change</button>'+
  axes.map((label,j)=>'<label class="titleRow" for="v'+j+'">'+label+'<span>'+ends[j].join(' / ')+'</span></label><input id="v'+j+'" data-axis="'+j+'" type="range" min="0" max="100" value="'+Math.round(100*edited[j])+'">').join('')+
  '<div class="titleRow">Finish<span id="finish">'+colors[edited[5]][0]+'</span></div><div class="swatches">'+colors.map(([name],i)=>'<button data-do="color" data-n="'+i+'" aria-label="'+name+'" title="'+name+'" style="--color:'+shade(i)+'" aria-pressed="'+(i===edited[5])+'"></button>').join('')+'</div>'+
  '<div class="rows"><button class="primary" data-do="store">'+icon('heart')+'Save form</button><button class="outlined" data-do="log">Session data</button></div>'+
  (!S.test.skip&&S.test.vote!==S.test.trial?'<button class="live" data-do="alternate">Use the alternative you picked</button>':'')+'</section>'
}
function adjust(fast=false){
 S.custom=edited.slice()
 views[0].change(edited,fast)
 $('.name').innerHTML='<h2>'+title(edited)+'</h2>'+meta(edited)
 $('.scene canvas').setAttribute('aria-label',title(edited)+' in '+colors[edited[5]][0]+'. Drag to rotate.')
 $('#finish').textContent=colors[edited[5]][0]
 document.querySelectorAll('.swatches button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.n===edited[5])))
 syncHearts();save()
}
stage.addEventListener('input',e=>{if(e.target.matches('[data-axis]')){edited[+e.target.dataset.axis]=+e.target.value/100;adjust(true)}})
stage.addEventListener('change',e=>{if(e.target.matches('[data-axis]'))adjust()})
function modelPanel(){
 if(mode==='check'){
  popup('Blind comparison','<p>The model’s estimates are hidden until you pick a shape or skip this check. Your answer is kept separate from the training choices.</p>')
  return
 }
 const {form,sd,mass}=model.summary()
 const bars=axes.map((name,j)=>{
  const low=Math.max(0,form[j]-sd[j]),high=Math.min(1,form[j]+sd[j])
  return '<div class="titleRow">'+name+'<span>'+ends[j][0]+' · '+Math.round(form[j]*100)+' / 100 · '+ends[j][1]+'</span></div><div class="track"><span class="bar" style="left:'+low*100+'%;width:'+(high-low)*100+'%"></span><span class="mean" style="left:'+form[j]*100+'%"></span></div>'
 }).join('')
 let summary=progress?insight()+'. The most likely finish is '+colors[form[5]][0]+' ('+Math.round(mass[form[5]]*100)+'% of the model weight).':'No votes yet. The model starts with 720 possible taste profiles and gives each equal weight.'
 let why=mode==='teach'?'<h3>Why this pair?</h3><p>'+(S.focus!=null?'You asked to isolate a feature. The other five properties match.':S.log.length?'The model compared 64 possible pairs. It picked the one expected to reveal the most about your taste.':'Everyone starts with the same two vessels. Later pairs depend on your choices.')+' Estimated information gain is '+model.info(pair).bits.toFixed(2)+' bits.</p>':'<h3>How the form was made</h3><p>The suggested shape averages the five coordinates across weighted taste profiles. The finish uses the colour with the most weight.</p>'
 const focus=mode==='teach'?'<h3>Compare just one feature</h3><div class="line focus">'+[...axes,'Finish'].map((a,j)=>'<button class="outlined" data-do="focus" data-n="'+j+'">'+a+'</button>').join('')+'</div>':''
 popup('Preference model','<p>'+summary+'</p>'+bars+
 '<p class="sep">The mark shows the estimated ideal on a 0 to 100 scale. The shaded band spans one standard deviation on either side. A wider band means more uncertainty.</p>'+why+focus+
 '<div class="line sep"><button class="outlined" data-do="log">'+icon('save')+'Session data</button><button data-do="restart">Start over</button></div>'+
 (progress?'<h3>Training choices</h3><p>Change an earlier vote to recompute the model. Later comparisons stay in the record.</p>'+S.log.map((t,i)=>t.vote===null?'':'<div class="mini"><div class="thumb"><canvas data-history="'+i+'" data-item="'+t.vote+'"></canvas></div><div>Picked '+letter(t.vote)+meta(t.pair[t.vote])+'</div><div class="thumb"><canvas data-history="'+i+'" data-item="'+(1-t.vote)+'"></canvas></div><button class="outlined" data-do="flip" data-n="'+i+'">Switch to '+letter(1-t.vote)+'</button></div>').join(''):''))
 panel.querySelectorAll('[data-history]').forEach(el=>{const t=S.log[+el.dataset.history];thumbs.push(Pottery.mount(el,t.pair[+el.dataset.item]))})
}
function help(){
 popup('How it works','<p>Clayform learns a ceramic design from eight choices, entirely in your browser.</p>'+
 '<h3>Compare the vessels</h3><p>Drag to rotate. Choose A or B with the buttons or keyboard. Skip a pair without training the model. A heart saves the piece separately.</p>'+
 '<h3>Teach the model</h3><p>Each choice changes the weight of 720 possible taste profiles. The next comparison aims to resolve disagreement among them. Open Model to compare one feature at a time, inspect estimates or correct a vote.</p>'+
 '<h3>Test and refine</h3><p>After eight choices, pick between the suggested form and a random shape in the same colour. Then adjust the design and download the geometry as an OBJ file.</p>'+
 '<h3>Research</h3><ul><li><a href="https://papers.nips.cc/paper/2007/hash/b6a1085a27ab7bff7550f8a3bd017df8-Abstract.html" target="_blank" rel="noopener">Active Preference Learning with Discrete Choice Data</a><small>Brochu et al. · NeurIPS 2007</small></li>'+
 '<li><a href="https://arxiv.org/abs/1112.5745" target="_blank" rel="noopener">Bayesian Active Learning for Classification and Preference Learning</a><small>Houlsby et al. · 2011</small></li></ul>'+
 '<p>'+(local?'This browser remembers your session and saved forms.':'Storage is unavailable here. Download your work before leaving.')+' Votes stay here. In the online design tool, only a description you choose to send goes to DeepSeek via OrcaRouter.</p>'+
 '<div class="line sep"><button class="primary" data-do="close">Back to studio</button><button data-do="restart">Start over</button></div>')
}
function saved(){
 popup('Saved forms',S.saved.length?'<p>Download a mesh or remove a piece from this browser.</p>'+S.saved.map((f,i)=>'<div class="mini"><div class="thumb"><canvas></canvas></div><div><strong>'+title(f)+'</strong>'+meta(f)+'</div><button data-do="export" data-n="'+i+'">'+icon('save')+'OBJ</button><button data-do="remove" aria-label="Remove '+title(f)+'" data-n="'+i+'">'+icon('trash')+'</button></div>').join(''):'<p>Use the heart on a vessel to keep it here. Saving a piece does not change the model.</p>')
 panel.querySelectorAll('canvas').forEach((el,i)=>thumbs.push(Pottery.mount(el,S.saved[i])))
}
function toggle(f,onlySave=false){
 const i=savedIndex(f)
 if(i<0){S.saved.unshift(f.slice());note('Form saved')}
 else if(!onlySave){S.saved.splice(i,1);note('Removed from saved forms')}
 else note('Already saved')
 save();syncHearts()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]')
 if(!b||b.disabled)return
 const n=+b.dataset.n
 switch(b.dataset.do){
  case 'close':panel.close();break
  case 'vote':choose(n);break
  case 'skip':choose(null);break
  case 'undo':S.focus=S.log.pop().focus;render();break
  case 'focus':S.focus=n;panel.close();render();break
  case 'help':help();break
  case 'model':modelPanel();break
  case 'saved':saved();break
  case 'fav':toggle(pair[n]);break
  case 'store':toggle(edited,true);break
  case 'remove':S.saved.splice(n,1);save();syncHearts();saved();break
  case 'export':case 'obj':{
   const f=b.dataset.do==='obj'?edited:S.saved[n]
   download('Clayform-'+title(f)+'.obj',Pottery.obj(f),'text/plain');break
  }
  case 'log':download('Clayform-session.json',JSON.stringify({version:1,axes,colors:colors.map(c=>c[0]),seed:S.seed,log:S.log,test:S.test,suggestion:model.summary(),manual:S.custom},null,2),'application/json');break
  case 'flip':
   if(mode==='edit'&&!b.hasAttribute('data-force')){
    popup('Change this vote?','<p>This recalculates the suggestion and restarts the blind check, clearing any manual edits. Saved pieces will stay in your collection.</p><div class="rows sep"><button data-do="model">Cancel</button><button class="primary" data-force data-do="flip" data-n="'+n+'">Change vote</button></div>')
    break
   }
   S.log[n].original??=S.log[n].vote;S.log[n].vote=1-S.log[n].vote;S.custom=null;S.test=null;panel.close();render();note('Preference updated');break
  case 'color':edited[5]=n;adjust();break
  case 'restore':S.custom=null;render();break
  case 'alternate':S.custom=S.test.pair[S.test.vote].slice();render();break
  case 'restart':popup('Start a new session?','<p>Your training choices and unsaved edits will be cleared. Saved forms will stay in your collection.</p><div class="rows sep"><button data-do="close">Cancel</button><button class="primary" data-do="confirm">Start over</button></div>');break
  case 'confirm':S={...fresh(),saved:S.saved};panel.close();render();break
 }
})
document.addEventListener('keydown',e=>{
 if(stage.hidden||panel.open||mode==='edit'||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
 if(['a','b'].includes(e.key.toLowerCase()))choose(e.key.toLowerCase()==='a'?0:1)
})
if(!['#study','#guided'].includes(location.hash))render()
