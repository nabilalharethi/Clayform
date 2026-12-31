/* The browser and the offline analysis use the same event replay. */
(function(root) {
'use strict'
const C = typeof module === 'undefined' ? root.Clay : require('./model')
const schema = 'clayform-pilot-1'
const protocols = ['selection', 'control']
const check = ok => {if(!ok) throw Error('Invalid or incomplete Clayform study record.')}
const index = (x,n) => Number.isInteger(x) && x >= 0 && x < n
const neutral = form => [...form.slice(0,5),3]
const outcomes = ['adaptive','random','guided']
const titles = {adaptive:'Adaptive',random:'Random pairs',guided:'With controls'}

class Session {
 constructor(protocol,seed) {
   check(protocols.includes(protocol) && index(seed,4294967296))
   this.protocol=protocol
   this.seed=seed
   const rand=C.rng(seed)
   const order=['adaptive',protocol==='selection'?'random':'guided']
   if(rand()<.5)order.reverse()
   this.rounds=order.map(method=>({method,log:[],changes:[],ratings:null,blind:null}))
   this.position=0
   this.step='train'
   this.events=[]
   this.axis=null
   this.winner=null
   this.firstSide=rand()<.5?0:1
   this.finalSide=rand()<.5?0:1
   this.refresh()
 }
 get round(){return this.rounds[this.position]}
 get progress(){return this.round.log.filter(t=>t.vote!==null).length}
 refresh(){
   const r=this.round
   this.model=C.fit(r.log)
   const k=r.log.length
   const seed=(this.seed+Math.imul(this.position+1,2246822519)+Math.imul(k+1,3266489917))>>>0
   const rand=C.rng(seed)
   if(this.progress===8){
     this.step='blind'
     r.proposal=this.model.summary().form
     // Neither question skips nor earlier edits affect foil generation or placement.
     const blind=C.rng(this.seed ^ (this.position ? 0x14e7a897 : 0x89373a11))
     r.side=blind()<.5?0:1
     this.pair=[neutral(r.proposal),neutral(C.randomForm(blind))]
     if(r.side)this.pair.reverse()
   }else if(this.axis!==null)this.pair=C.isolate(this.model,this.axis,seed)
   else if(!k)this.pair=this.firstSide?[C.first[1],C.first[0]]:C.first
   else if(r.method==='random')this.pair=[C.randomForm(rand),C.randomForm(rand)]
   else this.pair=this.model.next(seed)
 }
 act(action,...args){
   const r=this.round
   const [x,y]=args
   const choice=x===null||index(x,2)
   check(this.events.length < 400 && args.length===(action==='rate'?2:1))
   if(this.step==='train' && action==='axis'){
     check(r.method==='guided' && (x===null||index(x,6)))
     this.axis=x
     this.refresh()
   }else if(this.step==='train' && action==='flip'){
     check(r.method==='guided' && index(x,r.log.length) && r.log[x].vote!==null)
     r.log[x].vote=1-r.log[x].vote
     r.changes.push(x)
     this.refresh()
   }else if(this.step==='train' && action==='vote'){
     check(choice)
     r.log.push({vote:x,axis:this.axis,pair:this.pair})
     this.axis=null
     this.refresh()
   }else if(this.step==='blind' && action==='blind'){
     check(choice)
     r.blind=x===null?null:x===r.side
     this.step='rate'
   }else if(this.step==='rate' && action==='rate'){
     check([x,y].every(v=>v===null||(index(v,8)&&v>0)))
     r.ratings={control:x,trust:y}
     if(!this.position){
       this.position=1
       this.step='train'
       this.refresh()
     }else{
       this.step='final'
       this.pair=this.rounds.map(v=>neutral(v.proposal))
       if(this.finalSide)this.pair.reverse()
     }
   }else if(this.step==='final' && action==='final'){
     check(choice)
     this.winner=x===null?null:this.rounds[this.finalSide===x?0:1].method
     this.step='done'
   }else check(false)
   this.events.push([action,...args])
 }
 export(){
   check(this.step==='done')
   return {schema,protocol:this.protocol,seed:this.seed,events:this.events.map(e=>e.slice())}
 }
}

function replay(data){
 check(data?.schema===schema && Array.isArray(data.events) && data.events.length<=400)
 const s=new Session(data.protocol,data.seed)
 for(const event of data.events){
   check(Array.isArray(event) && event.length>=2 && event.length<=3)
   s.act(...event)
 }
 check(s.step==='done')
 return s
}

function summarize(records){
 check(Array.isArray(records) && records.length>0)
 const seen=new Set(), protocol=records[0]?.protocol
 const order={},final={skipped:0},conditions={}
 const features=[0,0,0,0,0,0]
 const paired={control:[0,0,0],trust:[0,0,0]}
 const other=protocol==='selection'?'random':'guided'
 for(const data of records){
   if(data?.protocol!==protocol) throw Error('Compare only one study type at a time.')
   if(seen.has(data?.seed))throw Error('Duplicate session. Import each record once.')
   const s=replay(data)
   seen.add(s.seed)
   const first=s.rounds[0].method
   order[first]=(order[first]||0)+1
   const pick=s.winner||'skipped'
   final[pick]=(final[pick]||0)+1
   for(const r of s.rounds){
     const t=conditions[r.method]??={selected:0,checked:0,skips:0,revised:0,focused:0,control:[],trust:[]}
     if(r.blind!==null){t.checked++;t.selected+=Number(r.blind)}
     t.skips+=r.log.filter(v=>v.vote===null).length
     t.revised+=Number(r.changes.length>0)
     const axes=new Set(r.log.filter(v=>v.axis!==null && v.vote!==null).map(v=>v.axis))
     t.focused+=Number(axes.size>0)
     for(const axis of axes)features[axis]++
     for(const name of ['control','trust'])if(r.ratings[name]!==null)t[name].push(r.ratings[name])
   }
   for(const name of ['control','trust']){
     const a=s.rounds.find(r=>r.method==='adaptive').ratings[name]
     const b=s.rounds.find(r=>r.method===other).ratings[name]
     if(a!==null && b!==null)paired[name][Math.sign(b-a)+1]++
   }
 }
 const methods={}
 for(const method of outcomes){
    const t=conditions[method]
    if(!t)continue
    for(const name of ['control','trust']){
      const values=t[name].sort((a,b)=>a-b),n=values.length
      t[name]={n,median:n?(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2:null}
    }
    methods[method]=t
 }
 return {protocol,sessions:seen.size,order,final,methods,features,paired}
}
const api={Session,replay,summarize,titles}
if(typeof module!=='undefined')module.exports=api
else root.ClayStudy=api
})(globalThis)
