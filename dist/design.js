/* A language request proposes relative edits. All geometry is made here. */
(function(root){
  'use strict'
  const C=typeof module==='undefined'?root.Clay:require('./model')
  const finishes=C.colors.map(c=>c[0])
  const samples=[
    ['Tall jade','Make it taller with a narrow mouth and a jade finish.',[2,0,-2,0,0],'Jade'],
    ['Wide bowl','A wide, low vessel with an open mouth and soft ribs.',[-3,-2,3,-2,0],null],
    ['Cobalt spiral','High shoulders, a strong twist and a deep blue glaze.',[0,2,0,0,3],'Cobalt']
  ]
  const revisions=typeof module==='undefined'?root.ClayRevisions:require('./revisions')
  const checked=revisions.check
  function preview(base,plan,strength=100,include=Array(6).fill(true)){
    return revisions.evaluate(base,null,plan,strength,include).form
  }
  function requestBody(text,follow=false){
    const prompt=text.trim()
    if(!prompt||prompt.length>240||/[\p{Cc}]/u.test(prompt))throw Error('Use 1–240 characters on one line.')
    return {task:follow?'clayfollow':'clayform',prompt}
  }
  if(typeof module!=='undefined'){
    module.exports={checked,preview,requestBody,samples}
    return
  }
  const hosted=document.documentElement.dataset.planner==='deepseek'&&location.protocol!=='file:'&&window.top===window
  const byId=id=>document.getElementById(id)
  function design(){
    if(stage.hidden||panel.open)return
    const inEditor=mode==='edit'
    let base=inEditor?edited.slice():[.52,.46,.54,.42,.3,0]
    const versions=new revisions.Versions(base)
    const holds=Array(6).fill(false)
    const names=[...C.axes,'Finish']
    const tiles=['Current','Preview'].map((name,i)=>`<div class="tile">
      <div class="scene"><canvas tabindex="0" aria-label="${name} vessel. Drag or use arrow keys to rotate."></canvas></div>
      <div class="designCaption">${name}<span id="glaze${i}"></span></div></div>`).join('')
    const examples=samples.map(([label],i)=>`<button type="button" class="outlined" data-sample="${i}">${label}</button>`).join('')
    const changes=names.map((name,i)=>`<div class="featureLine"><label class="designLine"><input type="checkbox" checked id="use${i}">${name}<span id="change${i}"></span></label>
        <button type="button" class="holdFeature" aria-pressed="false" aria-label="Hold ${name.toLowerCase()} across edits" id="hold${i}">Hold</button></div>`).join('')
    popup('Describe a form',`<section id="designLab">
      <div class="designLeft">
        <div class="designPair">${tiles}</div>
        <div class="designActions">
          <button type="button" class="primary" id="keepDesign">Apply preview</button>
          <button type="button" id="undoDesign" disabled>Undo</button>
          <button type="button" id="redoDesign" disabled>Redo</button>
          <button type="button" id="saveDesign">Save form</button>
          <button type="button" id="meshDesign">OBJ</button>
        </div>
        <p id="designNote" role="status"></p>
        <section id="revisionHistory" aria-label="Design history" hidden>
          <div class="between"><strong>Versions</strong><span>Choose a version to continue from it</span></div>
          <div id="versionStrip"></div>
          <div id="lastRevision"></div>
        </section>
      </div>
      <div class="designRight">
        <label for="designText">What would you change?</label>
        <textarea id="designText" rows="2" maxlength="240" placeholder="A taller vessel with a wider opening"></textarea>
        ${hosted?`<div class="designSend">
          <button type="button" class="primary" id="sendDesign">Send to DeepSeek</button>
          <button type="button" id="cancelDesign" hidden>Cancel</button></div>
          <p>Only the current text goes to DeepSeek via OrcaRouter. History and votes stay here. Leave private details out.</p>`:
          `<p>Examples work offline. <a href="https://www.nabil.se/research/clayform/index.html#design" target="_blank" rel="noopener noreferrer">Use your own words online</a></p>`}
        <div class="followTools" id="followTools" hidden>
          <span>Refine the last edit on this device</span>
          <button type="button" data-relative="half">Half as much</button>
          <button type="button" data-relative="repeat">Repeat</button>
          <button type="button" data-relative="undo">Reverse</button>
        </div>
        <div id="briefStatus" role="status"></div>
        <div class="designExamples"><span>Offline examples</span>${examples}</div>
        <div class="designOptions">
          <strong id="planSource"></strong>
          <label class="designLine" for="editStrength">Shape strength<output id="strengthText"></output></label>
          <input id="editStrength" type="range" min="0" max="150" step="5" value="100">
          <p>Uncheck once to skip a change. Hold a feature to protect it across edits.</p>${changes}
          <div id="whyEdits" aria-live="polite"></div>
        </div>
      </div>
    </section>`)
    const lab=byId('designLab'),field=byId('designText'),strength=byId('editStrength')
    const status=byId('briefStatus'),note=byId('designNote')
    const masks=names.map((_,i)=>byId('use'+i))
    const holdButtons=names.map((_,i)=>byId('hold'+i))
    const strip=byId('versionStrip')
    const [before,after]=Array.from(lab.querySelectorAll('canvas'),el=>Pottery.mount(el,base))
    thumbs.push(before,after)
    let plan=null,draft=base.slice(),pending
    const label=(v,i)=>i===5?finishes[v]:Number((v*100).toFixed(2))
    function writeReasons(el,reasons){
      el.replaceChildren()
      for(const row of reasons){
        const line=document.createElement('div')
        const term=document.createElement('strong')
        term.textContent=row.name+' · '
        line.append(term,row.reason)
        el.append(line)
      }
    }
    function drawHistory(){
      const entry=versions.active
      const hasParent=entry.parent!==null
      byId('revisionHistory').hidden=versions.entries.length<2
      byId('followTools').hidden=!hasParent
      field.placeholder=hasParent?'Halve the last change to the opening and add a little twist.':'A taller vessel with a wider opening'
      if(versions.entries.length<2)return
      for(let j=strip.children.length;j<versions.entries.length;j++){
        const step=versions.entries[j]
        const button=document.createElement('button')
        button.type='button'
        const thumbnail=document.createElement('canvas')
        thumbnail.setAttribute('aria-hidden','true')
        Pottery.thumbnail(thumbnail,step.form)
        const caption=step.parent===null?'Start':'V'+j
        button.append(thumbnail,caption)
        button.title=step.text
        button.setAttribute('aria-label',caption+' · '+step.text)
        button.onclick=()=>{
          if(j===versions.selected)return
          cancel()
          versions.select(j)
          displayVersion('Selected '+caption+'. New edits start here.')
        }
        strip.append(button)
      }
      Array.from(strip.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===versions.selected)))
      const active=strip.children[versions.selected]
      strip.scrollLeft=active.offsetLeft-strip.offsetLeft-strip.clientWidth/2+active.clientWidth/2
      const last=byId('lastRevision')
      const head=document.createElement('strong'),description=document.createElement('div')
      head.textContent=hasParent?'V'+versions.selected+' from '+(entry.parent?'V'+entry.parent:'Start')+' · '+entry.source:entry.text
      last.replaceChildren(head)
      if(hasParent){
        const text=document.createElement('p')
        text.textContent=entry.text
        writeReasons(description,entry.reasons)
        last.append(text,description)
      }
    }
    function paint(fast=false){
      const assessment=plan?revisions.evaluate(base,versions.previous,plan,+strength.value,masks.map(el=>el.checked),holds):null
      draft=assessment?.form||base.slice()
      after.change(draft,fast)
      byId('glaze0').textContent=finishes[base[5]]
      byId('glaze1').textContent=finishes[draft[5]]
      byId('strengthText').textContent=strength.value+'%'
      strength.disabled=!plan
      masks.forEach((box,i)=>{
        const touched=plan && (i===5?plan.finish!==null:plan.steps[i]!==0)
        box.disabled=!touched||holds[i]
        holdButtons[i].textContent=holds[i]?'Held':'Hold'
        holdButtons[i].setAttribute('aria-pressed',String(holds[i]))
        byId('change'+i).textContent=base[i]===draft[i]?label(base[i],i):label(base[i],i)+' → '+label(draft[i],i)
      })
      writeReasons(byId('whyEdits'),assessment?.reasons||[])
      byId('keepDesign').disabled=eq(base,draft)||!!pending
      byId('undoDesign').disabled=versions.active.parent===null||!!pending
      byId('redoDesign').disabled=!versions.redo.length||!!pending
      byId('saveDesign').disabled=byId('meshDesign').disabled=!eq(base,draft)||!!pending
    }
    function show(p,source){
      plan=p
      byId('planSource').textContent=source
      masks.forEach((box,i)=>box.checked=!!p&&(i===5?p.finish!==null:p.steps[i]!==0))
      strength.value='100'
      paint()
    }
    function cancel(){
      pending?.abort()
      pending=null
      if(hosted){
        byId('sendDesign').disabled=false
        byId('cancelDesign').hidden=true
      }
      status.textContent=''
    }
    function sample(i){
      cancel()
      const [,text,steps,finish]=samples[i]
      field.value=text
      note.textContent='Rotate either vessel to inspect its shape.'
      show({steps,finish},'Offline example · '+samples[i][0])
    }
    lab.querySelectorAll('[data-sample]').forEach(button=>button.onclick=()=>sample(+button.dataset.sample))
    field.readOnly=!hosted
    field.oninput=()=>{
      cancel()
      note.textContent=''
      show(null,'Waiting for a proposal')
    }
    holdButtons.forEach((button,j)=>button.onclick=()=>{
      holds[j]=!holds[j]
      paint()
    })
    lab.querySelectorAll('[data-relative]').forEach(button=>button.onclick=()=>{
      if(!versions.previous)return
      cancel()
      const command=button.dataset.relative
      const steps=base.slice(0,5).map((v,i)=>v===versions.previous[i]?0:command)
      const finish=command==='undo' && base[5]!==versions.previous[5]?'undo':null
      if(steps.every(v=>!v)&&finish===null){
        show(null,'Current form')
        status.textContent='The last edit only changed the finish. Try Reverse.'
        return
      }
      field.value=button.textContent+' · previous edit'
      show({steps,finish},'Local adjustment')
    })
    masks.forEach(box=>box.onchange=()=>paint())
    strength.oninput=()=>paint(true)
    strength.onchange=()=>paint()
    function displayVersion(message){
      base=versions.active.form.slice()
      if(inEditor){S.custom=base.slice();render()}
      field.value=''
      before.change(base)
      show(null,'Current form')
      status.textContent=''
      note.textContent=message
      drawHistory()
    }
    byId('keepDesign').onclick=()=>{
      versions.apply(plan,+strength.value,masks.map(el=>el.checked),holds,field.value.trim(),byId('planSource').textContent)
      displayVersion(inEditor?'Applied to the editor. Your votes are unchanged.':'Applied. Save a form to keep it after closing this window.')
    }
    byId('undoDesign').onclick=()=>{versions.back();displayVersion('Previous version selected.')}
    byId('redoDesign').onclick=()=>{versions.forward();displayVersion('Edit restored.')}
    byId('meshDesign').onclick=()=>download('Clayform-'+title(base)+'.obj',Pottery.obj(base),'text/plain')
    byId('saveDesign').onclick=()=>{
      toggle(base,true)
      note.textContent=local?'In your saved forms.':'Available in this tab. Download the OBJ to keep it.'
    }
    if(hosted){
      byId('cancelDesign').onclick=()=>{cancel();paint();status.textContent='Cancelled. No changes applied.'}
      byId('sendDesign').onclick=async()=>{
        cancel()
        let body
        try{body=requestBody(field.value,!!versions.previous)}catch(e){status.textContent=e.message;return}
        const controller=new AbortController()
        pending=controller
        byId('sendDesign').disabled=true
        byId('cancelDesign').hidden=false
        status.textContent='Waiting for DeepSeek…'
        show(null,'Preparing preview')
        const timer=setTimeout(()=>controller.abort(),28000)
        try{
          const response=await fetch('/api/research/ai',{method:'POST',signal:controller.signal,
            headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
            credentials:'omit',mode:'same-origin',redirect:'error'})
          if(!response.ok)throw Error(String(response.status))
          const data=checked(await response.json(),!!versions.previous)
          if(pending!==controller||!panel.open||!lab.isConnected)return
          cancel()
          show(data,'DeepSeek · suggested edits')
          status.textContent=eq(base,draft)?'No change. Check held features and the previous version.':'Review the changes before applying.'
        }catch(e){
          if(pending!==controller||!panel.open||!lab.isConnected)return
          cancel()
          status.textContent=e.message==='429'?'The free limit was reached. Try later or use an example.':
            e.message==='422'?'Try a more specific change, such as a wider mouth.':
            'DeepSeek is unavailable. Try an offline example.'
          show(null,'Current form')
        }finally{clearTimeout(timer)}
      }
    }
    panel.addEventListener('close',()=>{
      pending?.abort()
      lab.remove()
      if(location.hash==='#design')window.history.replaceState(null,'',location.href.split('#')[0])
    },{once:true})
    if(inEditor){
      note.textContent='Starting from your current editor settings.'
      show(null,'Current form')
    }else sample(0)
    drawHistory()
  }
  document.addEventListener('click',event=>{if(event.target.closest('[data-design]'))design()})
  function follow(){
    if(location.hash==='#design')design()
    else if(panel.open&&byId('designLab'))panel.close()
  }
  window.addEventListener('hashchange',follow)
  follow()
})(globalThis)
