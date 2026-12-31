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
  function checked(value){
    const {steps,finish}=value||{}
    if(!value||Object.keys(value).length!==2||!Object.hasOwn(value,'steps')||!Object.hasOwn(value,'finish')||
       !Array.isArray(steps)||steps.length!==5||!steps.every(x=>Number.isInteger(x)&&Math.abs(x)<=3)||
       !(finish===null||finishes.includes(finish))||(finish===null&&steps.every(x=>x===0)))
      throw Error('Try a clearer description of the shape or glaze.')
    return {steps:steps.slice(),finish}
  }
  function preview(base,plan,strength=100,include=Array(6).fill(true)){
    const {steps,finish}=checked(plan)
    if(!Number.isInteger(strength)||strength<0||strength>150||include.length!==6)throw Error('Check the edit controls.')
    const result=base.slice()
    steps.forEach((v,i)=>{
      if(include[i]&&v)result[i]=Math.max(0,Math.min(1,base[i]+v*.0012*strength))
    })
    if(include[5]&&finish!==null)result[5]=finishes.indexOf(finish)
    return result
  }
  function requestBody(text){
    const prompt=text.trim()
    if(!prompt||prompt.length>240||/[\p{Cc}]/u.test(prompt))throw Error('Use 1–240 characters on one line.')
    return {task:'clayform',prompt}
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
    const undoStack=[]
    const names=[...C.axes,'Finish']
    const tiles=['Current','Preview'].map((name,i)=>`<div class="tile">
      <div class="scene"><canvas tabindex="0" aria-label="${name} vessel. Drag or use arrow keys to rotate."></canvas></div>
      <div class="designCaption">${name}<span id="glaze${i}"></span></div></div>`).join('')
    const examples=samples.map(([label],i)=>`<button type="button" class="outlined" data-sample="${i}">${label}</button>`).join('')
    const changes=names.map((name,i)=>`<label class="designLine"><input type="checkbox" checked id="use${i}">${name}<span id="change${i}"></span></label>`).join('')
    popup('Describe a form',`<section id="designLab">
      <div class="designLeft">
        <div class="designPair">${tiles}</div>
        <div class="designActions">
          <button type="button" class="primary" id="keepDesign">Apply preview</button>
          <button type="button" id="undoDesign" disabled>Undo</button>
          <button type="button" id="saveDesign">Save form</button>
          <button type="button" id="meshDesign">OBJ</button>
        </div>
        <p id="designNote" role="status"></p>
      </div>
      <div class="designRight">
        <label for="designText">What would you change?</label>
        <textarea id="designText" rows="2" maxlength="240" placeholder="A taller vessel with a wider opening"></textarea>
        ${hosted?`<div class="designSend">
          <button type="button" class="primary" id="sendDesign">Send to DeepSeek</button>
          <button type="button" id="cancelDesign" hidden>Cancel</button></div>
          <p>Only your description goes through this site to OrcaRouter. Keep private details out. Your votes, designs and study data stay here.</p>`:
          `<p>Examples work offline. <a href="https://www.nabil.se/research/clayform/index.html#design" target="_blank" rel="noopener noreferrer">Use your own words online</a></p>`}
        <div id="briefStatus" role="status"></div>
        <div class="designExamples"><span>Offline examples</span>${examples}</div>
        <div class="designOptions">
          <strong id="planSource"></strong>
          <label class="designLine" for="editStrength">Shape strength<output id="strengthText"></output></label>
          <input id="editStrength" type="range" min="0" max="150" step="5" value="100">
          <p>Uncheck any change to keep the current value.</p>${changes}
        </div>
      </div>
    </section>`)
    const lab=byId('designLab'),field=byId('designText'),strength=byId('editStrength')
    const status=byId('briefStatus'),note=byId('designNote')
    const masks=names.map((_,i)=>byId('use'+i))
    const [before,after]=Array.from(lab.querySelectorAll('canvas'),el=>Pottery.mount(el,base))
    thumbs.push(before,after)
    let plan=null,draft=base.slice(),pending
    const label=(v,i)=>i===5?finishes[v]:Math.round(v*100)
    function paint(fast=false){
      draft=plan?preview(base,plan,+strength.value,masks.map(el=>el.checked)):base.slice()
      after.change(draft,fast)
      byId('glaze0').textContent=finishes[base[5]]
      byId('glaze1').textContent=finishes[draft[5]]
      byId('strengthText').textContent=strength.value+'%'
      strength.disabled=!plan
      masks.forEach((box,i)=>{
        const touched=plan && (i===5?plan.finish!==null:plan.steps[i]!==0)
        box.disabled=!touched
        byId('change'+i).textContent=base[i]===draft[i]?label(base[i],i):label(base[i],i)+' → '+label(draft[i],i)
      })
      byId('keepDesign').disabled=eq(base,draft)||!!pending
      byId('undoDesign').disabled=!undoStack.length||!!pending
      // Only a committed design can be saved or exported.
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
    masks.forEach(box=>box.onchange=()=>paint())
    strength.oninput=()=>paint(true)
    strength.onchange=()=>paint()
    function commit(form,message){
      base=form.slice()
      if(inEditor){S.custom=base.slice();render()}
      before.change(base)
      show(null,'Current form')
      status.textContent=''
      note.textContent=message
    }
    byId('keepDesign').onclick=()=>{
      undoStack.push(base.slice())
      if(undoStack.length>30)undoStack.shift()
      commit(draft,inEditor?'Applied to the editor. Your votes are unchanged.':'Applied here. Save the form to keep it in your collection.')
    }
    byId('undoDesign').onclick=()=>{if(undoStack.length)commit(undoStack.pop(),'Last edit undone.')}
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
        try{body=requestBody(field.value)}catch(e){status.textContent=e.message;return}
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
          const data=checked(await response.json())
          if(pending!==controller||!panel.open||!lab.isConnected)return
          cancel()
          show(data,'DeepSeek · suggested edits')
          status.textContent=eq(base,draft)?'These features are already at the requested limits.':'Review the changes before applying.'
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
      if(location.hash==='#design')window.history.replaceState(null,'',location.href.split('#')[0])
    },{once:true})
    if(inEditor){
      note.textContent='Starting from your current editor settings.'
      show(null,'Current form')
    }else sample(0)
  }
  document.addEventListener('click',event=>{if(event.target.closest('[data-design]'))design()})
  function follow(){
    if(location.hash==='#design')design()
    else if(panel.open&&byId('designLab'))panel.close()
  }
  window.addEventListener('hashchange',follow)
  follow()
})(globalThis)
