/* This view uses memory only. Studio state and saved forms are kept separate. */
(function(){
'use strict'
const { Session, summarize, titles }=ClayStudy
const axes=[...Clay.axes,'Finish']
const pilot=document.querySelector('#pilot')
const page=document.querySelector('#pilotContent')
const head=document.querySelector('header')
const regular=document.querySelector('#stage')
let study=null, mounts=[], protocol='selection',read=0
const button=(key,label,klass='outlined')=>`<button type="button" class="${klass}" data-study="${key}">${label}</button>`
const resetView=()=>{
  mounts.forEach(m=>m.release())
  mounts=[]
  read++
}
function paint(html,pair){
  resetView()
  page.innerHTML=html
  page.querySelectorAll('canvas').forEach((el,i)=>mounts.push(Pottery.mount(el,pair[i])))
  page.querySelector('h1')?.focus({preventScroll:true})
  window.scrollTo(0,0)
}
function open(){
  head.hidden=true
  regular.hidden=true
  views.forEach(v=>v.release())
  views=[]
  panel.close()
  pilot.hidden=false
  protocol=location.hash==='#guided'?'control':'selection'
  landing()
}
function close(){
  resetView()
  study=null
  page.replaceChildren()
  pilot.hidden=true
  head.hidden=regular.hidden=false
  if(location.hash==='#study'||location.hash==='#guided')history.replaceState(null,'',location.href.split('#')[0])
  render()
  document.querySelector('#startStudy').focus()
}
function landing(){
  study=null
  paint(`<div class="pilotWelcome">
    <div><p class="pilotLabel">Clayform · Preference study</p>
    <h1 tabindex="-1">Which shape feels like yours?</h1>
    <p>Make eight choices in each of two rounds. Rotate each piece and choose the one you would keep. You’ll judge two finished designs, then see how each was made.</p>
    <label class="protocol">Study type<select id="protocol">
      <option value="selection">How questions are chosen</option>
      <option value="control">How much control you have</option>
    </select></label>
    <p id="protocolHint"></p>
    <p class="pilotFine">Participation is voluntary. Skip any comparison or stop at any point. Choices, edits, skipped pairs and optional ratings stay in this tab until you leave. No name is requested. Only you can save or share a session file. A file can reveal your preferences.</p>
    <label class="agree"><input id="agree" type="checkbox"> I understand and choose to take part.</label>
    <button class="primary" data-study="begin" disabled>Start the two rounds</button>
    </div>
    <div class="tile pilotArt"><div class="scene"><canvas tabindex="0" aria-label="Sample vessel. Drag or use arrow keys to rotate."></canvas></div><div class="notes">Drag to rotate · Example only</div></div>
    </div>
    <details class="reviewPilot"><summary>Researcher tools · Review saved sessions</summary>
      <p>Open completed records from the same study type. Only include files you have permission to analyse. Reload to clear the report.</p>
      <input id="reviewFiles" type="file" accept=".json,application/json" multiple aria-label="Completed study files">
      <div id="reviewOutput" role="status"></div>
    </details>`,[[.68,.37,.31,.52,.78,0]])
  const select=page.querySelector('#protocol')
  select.value=protocol
  select.onchange=()=>{
    protocol=select.value
    page.querySelector('#protocolHint').textContent=protocol==='selection'?
      'Both rounds use your choices. The way the next pair is chosen changes between rounds.':
      'In one round, you can focus on a feature and revise earlier votes.'
    page.querySelector('#agree').checked=false
    page.querySelector('[data-study=begin]').disabled=true
  }
  select.onchange()
  page.querySelector('#agree').onchange=e=>page.querySelector('[data-study=begin]').disabled=!e.target.checked
  page.querySelector('#reviewFiles').onchange=review
}
async function review(e){
  const files=Array.from(e.target.files), ticket=++read
  const out=page.querySelector('#reviewOutput')
  e.target.value=''
  out.textContent='Checking records…'
  try{
    if(!files.length || files.length>100 || files.some(f=>f.size>32000))throw Error('Use 1–100 completed records up to 32 KB each.')
    const records=[]
    for(const f of files){
      records.push(JSON.parse(await f.text()))
      if(ticket!==read)return
    }
    const a=summarize(records)
    const rating=x=>x.n?x.median+' ('+x.n+')':'—'
    const t=Object.keys(a.methods)
    out.innerHTML=`<h2>${a.sessions} completed session${a.sessions===1?'':'s'}</h2>
    <p>Final choice · ${t.map(k=>titles[k]+' '+(a.final[k]||0)).join(' · ')} · Skipped ${a.final.skipped}</p>
    <div class="pilotResults">${t.map(k=>{
      const r=a.methods[k]
      return `<article><h3>${titles[k]}</h3><p>First in ${a.order[k]||0} sessions</p>
      <p>Proposal preferred to random alternative · ${r.selected} / ${r.checked} answered</p>
      <p>Median control · ${rating(r.control)}<br>Median trust · ${rating(r.trust)}</p>
      <p>Training skips · ${r.skips}<br>Sessions with corrections · ${r.revised}<br>Sessions with a focused vote · ${r.focused}</p></article>`
    }).join('')}</div>
    ${a.protocol==='control'?'<p>Sessions with a focused vote by feature · '+axes.map((name,i)=>name+' '+a.features[i]).join(' · ')+'</p>':''}
    <p>Paired ratings in the order ${titles[t[0]]} higher / tied / ${titles[t[1]]} higher</p>
    <p>Control · ${a.paired.control.join(' / ')} &nbsp; Trust · ${a.paired.trust.join(' / ')}</p>
    <p>Numbers in parentheses count answered ratings. Paired ratings exclude missing responses. These are descriptive results for the selected files.</p>`
  }catch(err){
    out.textContent=err.message.startsWith('Duplicate session')||err.message.startsWith('Compare only')?err.message:'Check the study files. Use 1–100 unique completed records of one type, up to 32 KB each.'
  }
}

function titleBlock(title,copy){
 const label=study.step==='final'?'Final comparison':study.step==='done'?'Study complete':'Round '+(study.position+1)+' of 2'
 return `<div class="intro"><div class="pilotLabel">${label}</div><h1 tabindex="-1">${title}</h1><p>${copy}</p></div>`
}
function rating(key,label){
 return `<fieldset><legend>${label}</legend>
 <div class="scale">${Array.from({length:7},(_,i)=>`<label><input type="radio" name="${key}" value="${i+1}"><span>${i+1}</span></label>`).join('')}</div>
 <div class="between"><span>Strongly disagree</span><span>Strongly agree</span></div>
 <label class="omit"><input type="radio" name="${key}" value=""> Prefer not to answer</label></fieldset>`
}
function round(){
 const s=study,r=s.round
 if(s.step==='done')return done()
 if(s.step==='rate'){
    paint(titleBlock('How did that round feel?','Both ratings are optional. Leave a question blank to skip it.')+`<form id="rateStudy">
      ${rating('control','I felt in control of the design.')}
      ${rating('trust','I trusted the tool to reflect my preferences.')}
      <button class="primary">${s.position?'Compare the two proposals':'Start round two'}</button>
    </form>`)
    page.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      const data=new FormData(e.target)
      s.act('rate',+data.get('control')||null,+data.get('trust')||null)
      round()
    }
    return
 }
 const teach=s.step==='train',guided=teach&&r.method==='guided'
 const heading=teach?'Which form do you prefer?':s.step==='blind'?'Which shape would you keep?':'Which design is closer to your taste?'
 const copy=teach?`Choice ${s.progress+1} of 8 · Drag to rotate. Skipped pairs don’t count.`:
   s.step==='blind'?'One proposal and one random alternative. Both use the same glaze.':'One proposal from each round, with left and right assigned at random. Judge the shape alone.'
 let tools=''
 if(guided){
   tools=`<div class="pilotTools"><label>Compare <select id="axis"><option value="-1">Any feature</option>
   ${axes.map((a,i)=>`<option value="${i}" ${s.axis===i?'selected':''}>${a} alone</option>`).join('')}</select></label>`
   if(s.progress)tools+='Change a vote '+r.log.map((t,i)=>t.vote===null?'':button('flip-'+i,(i+1)+' · '+('AB'[t.vote]))).join('')
   tools+='</div>'
 }
 const cards=s.pair.map((f,i)=>`<section class="tile">
   <div class="key">Form ${'AB'[i]}</div>
   <div class="scene"><canvas tabindex="0" aria-label="Form ${'AB'[i]}. Rotate with arrow keys or drag."></canvas></div>
   <div class="caption">${button(String(i),'Choose '+'AB'[i],'primary')}</div>
 </section>`).join('')
 paint(titleBlock(heading,copy)+tools+'<div class="gallery">'+cards+'</div><div class="pilotActions">'+
   button('skip',teach?'Skip this pair':'Skip comparison')+'</div>'+
   (guided?'<p class="notes">A correction updates your model. The pairs you already saw stay fixed.</p>':''),s.pair)
 if(guided)page.querySelector('#axis').onchange=e=>{
   if(s.events.length>=396){round();return}
   s.act('axis',e.target.value==='-1'?null:+e.target.value)
   round()
   page.querySelector('#axis').focus()
 }
}
function done(){
 const s=study
 const result=s.winner?`You chose the proposal from round ${s.rounds.findIndex(r=>r.method===s.winner)+1}.`:'You skipped the final comparison.'
 const cards=s.rounds.map((r,i)=>{
   const why=r.method==='random'?'After the opener, each pair was sampled at random. Your votes still shaped the final design.':
   r.method==='guided'?'Your feature requests replaced the next adaptive pair. Corrections updated the model.':
   'After the opener, the model searched 64 pairs for the one expected to reveal the most about your taste.'
   return `<article class="tile"><div class="scene"><canvas tabindex="0" aria-label="Round ${i+1} proposal"></canvas></div><div class="pilotDescription">
   <h2>${i+1} · ${titles[r.method]}</h2><p>${why}</p>
   <p>Blind check · ${r.blind===null?'Skipped':r.blind?'Proposal chosen':'Random alternative chosen'}</p>
   <p>Control ${r.ratings.control??'—'} / 7 &nbsp; Trust ${r.ratings.trust??'—'} / 7</p></div></article>`
 }).join('')
 paint(titleBlock('Your two proposals',result+' One session can’t establish which method works better.')+
   '<div class="gallery pilotEnd">'+cards+'</div><div class="pilotActions">'+button('download','Save study JSON','primary')+button('discard','Clear and leave')+
   '</div><p class="notes">Saved files remain on your device. Share only if you choose to.</p>',s.rounds.map(r=>[...r.proposal.slice(0,5),3]))
}

document.querySelector('#startStudy').onclick=()=>{location.hash='study'}
window.addEventListener('hashchange',()=>{
 if(pilot.hidden && ['#study','#guided'].includes(location.hash))open()
 else if(!pilot.hidden && !['#study','#guided'].includes(location.hash))close()
})
pilot.addEventListener('click',e=>{
 const btn=e.target.closest('button[data-study]')
 if(!btn||btn.disabled)return
 const cmd=btn.dataset.study
 if(cmd==='leave'||cmd==='discard'){
   if(study && study.step!=='done' && !confirm('End the study and clear your choices?'))return
   return close()
 }
 if(cmd==='begin'){
   if(!page.querySelector('#agree').checked)return
   study=new Session(protocol,crypto.getRandomValues(new Uint32Array(1))[0])
   return round()
 }
 if(!study)return
 if(cmd==='download'){
    download('Clayform-study-'+study.seed+'.json',JSON.stringify(study.export()),'application/json')
    return
 }
 if(study.events.length>=396){
    alert('The session limit has been reached. Leave the study to clear this session.')
    return
 }
 if(cmd.startsWith('flip-')){
   study.act('flip',Number(cmd.slice(5)))
   round()
   page.querySelector('[data-study="'+cmd+'"]').focus()
   return
 }
 else study.act(study.step==='train'?'vote':study.step,cmd==='skip'?null:Number(cmd))
 round()
})
if(location.hash==='#study'||location.hash==='#guided')open()
})()
