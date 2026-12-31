const test=require('node:test')
const assert=require('node:assert/strict')
const {Session,replay,summarize}=require('../dist/study')
const C=require('../dist/model')

function train(s){
  while(s.step==='train') s.act('vote',s.progress%2)
}
function finish(s,omit=false){
  for(let i=0;i<2;i++){
    train(s)
    const adaptive=s.round.method==='adaptive'
    s.act('blind',omit?null:s.round.side)
    s.act('rate',omit?null:adaptive?3:6,adaptive?4:4)
  }
  s.act('final',omit?null:s.finalSide)
  return s.export()
}

test('Both orders start with the same pair, a fresh model and exactly eight votes',()=>{
 for(const seed of [1,1000]){
   const s=new Session('selection',seed)
   assert.equal(s.round.method,seed===1?'random':'adaptive')
   const opening=s.pair
   const prior=s.model.summary()
   s.act('vote',null)
   assert.equal(s.progress,0)
   assert.deepEqual(s.model.summary(),prior)
   train(s)
   assert.equal(s.round.log.length,9)
   assert.equal(s.step,'blind')
   assert.deepEqual(s.pair[s.round.side],[...s.round.proposal.slice(0,5),3])
   assert.equal(s.pair[1-s.round.side][5],3)
   const proposal=s.model.summary()
   s.act('blind',1-s.round.side)
   assert.equal(s.round.blind,false)
   assert.deepEqual(s.model.summary(),proposal)
   s.act('rate',null,null)
   assert.deepEqual(s.pair,opening)
   assert.deepEqual(s.model.summary(),prior)
   assert.equal(s.progress,0)
 }
})

test('Guided requests isolate one dimension and expire. Revisions retain displayed pairs',()=>{
 const s=new Session('control',1)
 assert.equal(s.round.method,'guided')
 for(let j=0;j<6;j++){
   s.act('axis',j)
   const [a,b]=s.pair
   assert.deepEqual(a.flatMap((x,k)=>x===b[k]?[]:[k]),[j])
   s.act('vote',0)
   assert.equal(s.axis,null)
 }
 const fixed=s.round.log.map(t=>t.pair)
 const before=s.model.summary()
 s.act('flip',2)
 assert.equal(s.progress,6)
 assert.equal(s.round.log[2].vote,1)
 assert.deepEqual(s.round.log.map(t=>t.pair),fixed)
 assert.notDeepEqual(s.model.summary(),before)
 assert.deepEqual(s.model.summary(),C.fit(s.round.log).summary())
 const record=finish(s)
 const summary=summarize([record])
 assert.deepEqual(summary.features,[1,1,1,1,1,1])
 assert.equal(summary.methods.guided.revised,1)
 assert.equal(summary.methods.guided.focused,1)
 assert.deepEqual(replay(record).rounds,s.rounds)
})

test('Blind checks are independent of skips, final placement maps back to the right method',()=>{
 const positions=new Set()
 for(const seed of [1,2,3,4]){
   const s=new Session('selection',seed),other=new Session('selection',seed)
   other.act('vote',null)
   train(s)
   train(other)
   assert.equal(s.round.side,other.round.side)
   assert.deepEqual(s.pair[1-s.round.side],other.pair[1-other.round.side])
   const data=finish(s)
   assert.deepEqual(s.pair[s.finalSide],[...s.rounds[0].proposal.slice(0,5),3])
   assert.equal(s.winner,s.rounds[0].method)
   positions.add(s.finalSide)
   data.events.at(-1)[1]=1-s.finalSide
   assert.equal(replay(data).winner,s.rounds[1].method)
   assert.equal(s.export().events.at(-1)[1],s.finalSide)
 }
 assert.equal(positions.size,2)
})

test('Aggregate ratings exclude missing values and pair by method across orders',()=>{
 const a=new Session('selection',1)
 a.act('vote',null)
 const b=new Session('selection',1000)
 const c=new Session('selection',42)
 const report=summarize([finish(a),finish(b),finish(c,true)])
 assert.equal(report.sessions,3)
 assert.equal(report.methods.random.skips,1)
 assert.equal(report.methods.adaptive.selected,2)
 assert.equal(report.methods.adaptive.checked,2)
 assert.deepEqual(report.methods.adaptive.control,{n:2,median:3})
 assert.deepEqual(report.paired.control,[0,0,2])
 assert.deepEqual(report.paired.trust,[0,3,0])
 assert.deepEqual(report.final,{skipped:1,random:1,adaptive:1})
 const missing=summarize([c.export()])
 assert.deepEqual(missing.methods.random.control,{n:0,median:null})
 assert.equal(missing.methods.random.checked,0)
})

test('Only completed, well-formed records of a single protocol can be analysed',()=>{
 const s=new Session('selection',1000)
 assert.throws(()=>s.export())
 assert.throws(()=>s.act('axis',0))
 assert.throws(()=>s.act('flip',0))
 assert.throws(()=>s.act('blind',1))
 assert.throws(()=>s.act('vote',2))
 const data=finish(s)
 assert.deepEqual(Object.keys(data),['schema','protocol','seed','events'])
 assert.throws(()=>summarize([data,data]),/Duplicate/)
 assert.throws(()=>summarize([data,finish(new Session('control',42))]),/one study/)
 for(const bad of [{seed:-1},{seed:2**32},{protocol:'other'},{schema:'other'},
   {events:data.events.slice(0,-1)},{events:[...data.events,['vote',1]]},
   {events:Array(401).fill(['vote',null])},{events:[['axis',0]]}]){
   assert.throws(()=>replay({...data,...bad}),/Invalid/)
 }
 const rating=data.events.find(e=>e[0]==='rate')
 rating[1]=8
 assert.throws(()=>replay(data),/Invalid/)
})
