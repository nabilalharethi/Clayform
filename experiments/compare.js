// Matched trials. Separate random streams for test pairs, query generation and feedback.
const {Model,first,randomForm,utility,rng,chance}=require('../dist/model')
const n=120
const records=[]
for(let i=0;i<n;i++){
 const R=rng(1822745+i*81619),target=randomForm(R)
 const holdout=Array.from({length:80},()=>[randomForm(R),randomForm(R)])
 const seeds=Array.from({length:8},()=>Math.floor(R()*2**32))
 const responses=seeds.map(()=>R())
 function trial(active){
  const m=new Model()
  for(let j=0;j<8;j++){
   const r=rng(seeds[j])
   const [a,b]=j===0?first:active?m.next(seeds[j]):[randomForm(r),randomForm(r)]
   responses[j]<chance(target,a,b)?m.vote(a,b):m.vote(b,a)
  }
  const score=holdout.reduce((s,pair)=>s+Number((m.info(pair).p>.5)===(utility(target,pair[0])>utility(target,pair[1]))),0)/holdout.length
  return [score,-utility(target,m.summary().form)+.66]
 }
 records.push([i,...trial(true),...trial(false)])
}
const avg=x=>x.reduce((s,t)=>s+t,0)/x.length
const summary={}
for(const [k,name] of [[1,'accuracy'],[2,'utility_gap']]){
 const diffs=records.map(r=>r[k]-r[k+2]),mean=avg(diffs)
 const se=Math.sqrt(avg(diffs.map(x=>(x-mean)**2))/(n-1))
 summary[name]={adaptive:avg(records.map(r=>r[k])),random:avg(records.map(r=>r[k+2])),difference:mean,paired_95_normal:[mean-1.96*se,mean+1.96*se]}
}
console.log(summary)
const fs=require('node:fs')
fs.writeFileSync(__dirname+'/trials.csv','id,adaptive_accuracy,adaptive_gap,random_accuracy,random_gap\n'+records.map(r=>r.join(',')).join('\n')+'\n')
fs.writeFileSync(__dirname+'/summary.json',JSON.stringify(summary,null,2)+'\n')
