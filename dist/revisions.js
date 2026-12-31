/* Applied revisions are a tree. Resolving a relative request uses the actual
   change on the selected branch, after scaling, clipping and feature holds. */
(function(root){
  'use strict'
  const C=typeof module==='undefined'?root.Clay:require('./model')
  const finishes=C.colors.map(c=>c[0])
  const names=[...C.axes,'Finish']
  const direction=[['wider body','taller body'],['lower shoulder','higher shoulder'],
    ['narrower opening','wider opening'],['softer fluting','finer fluting'],['less twist','more twist']]
  const round=x=>Number((x*100).toFixed(2))
  const clamp=x=>Math.min(1,Math.max(0,x))
  const validForm=f=>Array.isArray(f)&&f.length===6&&f.slice(0,5).every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&Number.isInteger(f[5])&&!!finishes[f[5]]
  function check(value,follow=false){
    const {steps,finish}=value||{}
    const allowed=x=>(Number.isInteger(x)&&Math.abs(x)<=3)||(follow&&['repeat','half','undo'].includes(x))
    if(!value||Object.keys(value).length!==2||!Object.hasOwn(value,'steps')||!Object.hasOwn(value,'finish')||
       !Array.isArray(steps)||steps.length!==5||!steps.every(allowed)||
       !(finish===null||finishes.includes(finish)||(follow&&finish==='undo'))||(finish===null&&steps.every(x=>x===0)))
      throw Error('Try a clearer description of the shape or glaze.')
    return {steps:steps.slice(),finish}
  }
  function evaluate(current,previous,proposal,strength=100,include=Array(6).fill(true),locks=Array(6).fill(false)){
    if(!validForm(current)||(previous&&!validForm(previous))||!Number.isInteger(strength)||strength<0||strength>150||
      ![include,locks].every(a=>Array.isArray(a)&&a.length===6&&a.every(v=>typeof v==='boolean')))throw Error('Check the edit controls.')
    const {steps,finish}=check(proposal,!!previous)
    const form=current.slice(),reasons=[]
    for(const [i,cmd] of [...steps,finish].entries()){
      if(cmd===0||cmd===null)continue
      const from=current[i],old=previous?.[i],delta=from-old
      let target,why
      if(i===5){
        target=cmd==='undo'?old:finishes.indexOf(cmd)
        why=cmd==='undo'?'restored the earlier glaze':'requested glaze'
      }else if(typeof cmd==='number'){
        target=from+cmd*.0012*strength
        why=Math.abs(cmd)+' '+(Math.abs(cmd)===1?'step':'steps')+' at '+strength+'%'
      }else{
        const scale=strength/100
        const requested=cmd==='repeat'?delta:cmd==='undo'?-delta:-delta/2
        target=cmd==='undo'&&strength===100?old:from+requested*scale
        why=({repeat:'repeat the previous change',undo:'reverse the previous change',half:'halve the previous change'})[cmd]
        if(strength!==100)why+=' at '+strength+'%'
      }
      const clipped=i<5&&target!==clamp(target)
      if(i<5)target=clamp(target)
      let reason
      if(locks[i])reason='held across edits'
      else if(!include[i])reason='excluded from this preview'
      else if(target===from){
        reason=clipped?'already at the design limit':cmd==='undo'||cmd==='half'||cmd==='repeat'?'no previous change to adjust':i===5?'already selected':'strength is zero'
      }else{
        form[i]=target
        const movement=i===5?finishes[from]+' → '+finishes[target]:direction[i][Number(target>from)]+' ('+round(from)+' → '+round(target)+')'
        reason=movement+' · '+why+(clipped?' · limited to the design range':'')
      }
      reasons.push({axis:i,name:names[i],reason,changed:form[i]!==from})
    }
    return {form,reasons}
  }
  class Versions{
    constructor(form){
      if(!validForm(form))throw Error('Invalid form.')
      this.entries=[{form:form.slice(),parent:null,text:'Starting form',source:'Studio',reasons:[]}]
      this.selected=0
      this.redo=[]
    }
    get active(){return this.entries[this.selected]}
    get previous(){return this.entries[this.active.parent]?.form}
    apply(plan,strength,include,locks,text,source){
      const {form,reasons}=evaluate(this.active.form,this.previous,plan,strength,include,locks)
      if(!reasons.some(r=>r.changed))throw Error('No changes to apply.')
      this.entries.push({form,parent:this.selected,text,source,reasons})
      this.select(this.entries.length-1)
    }
    select(id){
      if(!Number.isInteger(id)||!this.entries[id])throw Error('Unknown revision.')
      this.selected=id
      this.redo=[]
    }
    back(){
      if(this.active.parent===null)return
      this.redo.push(this.selected)
      this.selected=this.active.parent
    }
    forward(){
      if(this.redo.length)this.selected=this.redo.pop()
    }
  }
  const api={check,evaluate,Versions}
  if(typeof module!=='undefined')module.exports=api
  else root.ClayRevisions=api
})(globalThis)
