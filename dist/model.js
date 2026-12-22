/* Bayesian inference on a finite set of possible tastes, shared with Node. */
(function(root){
'use strict'
const axes=['Proportion','Shoulder','Opening','Fluting','Twist']
const ends=[['Wide','Tall'],['Low','High'],['Narrow','Open'],['Soft','Fine'],['Straight','Spiral']]
const colors=[['Terracotta',[192,79,41]],['Cobalt',[34,60,150]],['Jade',[45,112,97]],['Chalk',[216,205,185]],['Charcoal',[61,57,58]],['Saffron',[210,139,36]]]
const first=[[.38,.29,.26,.43,.85,0],[.64,.73,.60,.85,.08,1]]
function rng(s){return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function randomForm(rand){return [rand(),rand(),rand(),rand(),rand(),Math.floor(rand()*6)]}
function makePrior(n=720,seed=1828){
 const rand=rng(seed)
 return Array.from({length:n},(_,i)=>{const x=randomForm(rand);x[5]=i%6;return x})
}
const importance=[1.35,.8,.9,.7,1.05]
function utility(target,form){
 let u=target[5]===form[5]?.66:0
 for(let k=0;k<5;k++)u-=importance[k]*(target[k]-form[k])**2
 return u
}
function chance(target,a,b){return 1/(1+Math.exp(3.2*(utility(target,b)-utility(target,a))))}
function entropy(p){return p<=0||p>=1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p)}
class Model{
 constructor(prior=makePrior()){
  this.prior=prior
  this.w=new Float64Array(prior.length).fill(1/prior.length)
 }
 vote(a,b){
  let total=0
  for(let i=0;i<this.w.length;i++)total+=this.w[i]*=chance(this.prior[i],a,b)
  for(let i=0;i<this.w.length;i++)this.w[i]/=total
  return this
 }
 info([a,b]){
  let p=0,inner=0
  for(let i=0;i<this.w.length;i++){
   const q=chance(this.prior[i],a,b)
   p+=this.w[i]*q;inner+=this.w[i]*entropy(q)
  }
  return {p,bits:Math.max(0,entropy(p)-inner)}
 }
 summary(){
  const mu=[0,0,0,0,0],second=mu.slice(),mass=colors.map(()=>0)
  this.prior.forEach((v,i)=>{
   const w=this.w[i];mass[v[5]]+=w
   for(let j=0;j<5;j++){mu[j]+=w*v[j];second[j]+=w*v[j]**2}
  })
  const sd=mu.map((m,i)=>Math.sqrt(Math.max(0,second[i]-m*m)))
  return {form:[...mu,mass.indexOf(Math.max(...mass))],mass,sd}
 }
 draw(rand){
  let t=rand()
  for(let i=0;i<this.w.length;i++){t-=this.w[i];if(t<=0)return this.prior[i].slice()}
  return this.prior.at(-1).slice()
 }
 next(seed,count=64){
  const rand=rng(seed), favourite=this.summary().form
  let best,score=-Infinity
  for(let i=0;i<count;i++){
   const a=this.draw(rand),b=this.draw(rand)
   if(i%4===0)a[5]=b[5]=favourite[5]
   if(i%4===1){
    const j=Math.floor(rand()*5)
    for(let k=0;k<6;k++)if(k!==j)a[k]=b[k]=favourite[k]
    a[j]=.04;b[j]=.96
   }
   if(i%4===2){a[5]=favourite[5];b[5]=(a[5]+1+Math.floor(rand()*5))%6}
   const pair=rand()<.5?[a,b]:[b,a]
   const {bits}=this.info(pair)
   if(bits>score){best=pair;score=bits}
  }
  return best
 }
}
// Let the person isolate a single feature instead of answering a mixed question.
function isolate(model,axis,seed){
 const a=model.summary().form.slice(),b=a.slice(),rand=rng(seed)
 if(!Number.isInteger(axis)||axis<0||axis>5)throw new RangeError("Unknown axis")
 if(axis===5)b[5]=(a[5]+1+Math.floor(rand()*5))%6
 else {a[axis]=.07;b[axis]=.93}
 return rand()<.5?[a,b]:[b,a]
}
function fit(log){
 const m=new Model()
 for(const t of log)if(t.vote!==null)m.vote(t.pair[t.vote],t.pair[1-t.vote])
 return m
}
const api={Model,isolate,axes,ends,colors,first,randomForm,utility,makePrior,fit,rng,chance}
if(typeof module!=='undefined')module.exports=api
else root.Clay=api
})(globalThis)
