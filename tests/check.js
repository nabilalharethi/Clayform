const test=require('node:test')
const assert=require('node:assert/strict')
const C=require('../dist/model')
const P=require('../dist/pottery')
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8)
test('Prior is balanced and normalized',()=>{
 const m=new C.Model()
 near(m.w.reduce((a,b)=>a+b),1)
 for(const p of m.summary().mass)near(p,1/6)
})
test('Paired votes move the estimate toward the selected vessel',()=>{
 const m=new C.Model(),p=m.info(C.first).p
 m.vote(...C.first)
 assert.ok(m.info(C.first).p>p)
 near(m.w.reduce((a,b)=>a+b),1)
})
test('Order is symmetric and identical options are uninformative',()=>{
 const m=new C.Model(),a=m.info(C.first),b=m.info([...C.first].reverse())
 near(a.p+b.p,1);near(a.bits,b.bits);near(m.info([C.first[0],C.first[0]]).bits,0)
})
test('Undo, skip and correction reproduce the appropriate posterior',()=>{
 const l=[{pair:C.first,vote:0},{pair:C.first,vote:null}]
 assert.deepEqual(C.fit(l).w,C.fit(l.slice(0,1)).w)
 assert.deepEqual(C.fit(l.slice(1)).w,new C.Model().w)
 l[0].vote=1
 assert.deepEqual(C.fit(l).w,new C.Model().vote(C.first[1],C.first[0]).w)
})
test('An isolated comparison changes exactly the intended attribute',()=>{
 const m=new C.Model()
 for(let j=0;j<6;j++){
  const [a,b]=C.isolate(m,j,123)
  for(let i=0;i<6;i++)assert.equal(a[i]!==b[i],i===j)
 }
})
test('Query selection is reproducible and looks for information',()=>{
 const m=new C.Model().vote(...C.first)
 const pair=m.next(611)
 assert.deepEqual(pair,m.next(611))
 assert.ok(m.info(pair).bits>=m.info(m.next(611,1)).bits)
})
test('Every estimate is finite at eight steps',()=>{
 const m=new C.Model()
 for(let j=0;j<8;j++){
  const pair=j?m.next(j*7981):C.first
  m.vote(pair[j%2],pair[1-j%2])
  assert.ok(m.summary().form.slice(0,5).every(n=>n>=0&&n<=1))
  assert.ok(m.summary().sd.every(Number.isFinite))
 }
})
test('Mesh coordinates and normals are finite at both limits',()=>{
 for(let z of [0,1]){
  const m=P.geometry([z,z,z,z,z,0])
  assert.ok(m.pos.every(Number.isFinite)&&m.norm.every(Number.isFinite))
 }
})
test('OBJ export has a closed, consistently oriented triangle surface',()=>{
 const lines=P.obj(C.first[0]).split('\n')
 const verts=lines.filter(x=>x.startsWith('v ')).length
 const edges=new Map()
 let faces=0
 for(const l of lines)if(l.startsWith('f ')){
  faces++
  const p=l.slice(2).split(' ').map(Number)
  for(let j=0;j<3;j++){
   const a=p[j],b=p[(j+1)%3]
   assert.ok(a>0&&a<=verts&&a!==b)
   const k=Math.min(a,b)*verts+Math.max(a,b)
   if(!edges.has(k))edges.set(k,a<b?1:-1)
   else{assert.equal(edges.get(k),a<b?-1:1);edges.set(k,0)}
  }
 }
 assert.equal(verts-edges.size+faces,2)
 for(let v of edges.values())assert.equal(v,0)
})
test('The audit reconstructs corrected votes and excludes the final blind response',()=>{
 const audit=require('../experiments/audit')
 const log=[{vote:1,original:0,pair:C.first},{vote:null,pair:C.first}]
 const result=audit({version:1,log,suggestion:C.fit(log).summary(),test:{vote:0,trial:1}})
 assert.equal(result.choices.length,1)
 assert.equal(result.choices[0].corrected,true)
 assert.equal(result.skips,1)
 assert.ok(result.matchesExport)
 assert.equal(result.blindSelection,'random')
})
