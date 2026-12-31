const test=require('node:test')
const assert=require('node:assert/strict')
const {checked,preview,requestBody,samples}=require('../dist/design')
const base=Object.freeze([.52,.46,.54,.42,.3,0])
const plan=Object.freeze({steps:[2,0,-2,0,0],finish:'Jade'})

test('Only a short description is sent, without designs, preference history or study events',()=>{
  assert.deepEqual(requestBody('  Gör den högre  '),{task:'clayform',prompt:'Gör den högre'})
  for(const s of ['  ','x'.repeat(241),'A\nB'])assert.throws(()=>requestBody(s))
})

test('Preview applies relative geometry edits from the current form without accumulating drift',()=>{
  const edited=preview(base,plan)
  assert.deepEqual(edited,[.76,.46,.54-.24,.42,.3,2])
  assert.deepEqual(preview(base,plan,50,[false,true,true,true,true,false]),[.52,.46,.54-.12,.42,.3,0])
  assert.deepEqual(preview(base,plan,0),[...base.slice(0,5),2])
  assert.deepEqual(preview(base,plan),edited)
  assert.deepEqual(preview(base,plan,100,Array(6).fill(false)),base)
  assert.deepEqual(preview(base,{steps:[3,-3,3,-3,-3],finish:null},150),[1,0,1,0,0,0])
})

test('Rejects unknown or empty edits, impossible steps and markup',()=>{
  for(const invalid of [null,{},'code',{...plan,html:'unexpected'},{...plan,finish:'<script>'},
    {steps:[0,0,0,0,0],finish:null},{...plan,steps:[0,0,0,0,1.5]},{...plan,steps:[4,0,0,0,0]},
    {...plan,steps:[0,0,0,0]},{...plan,steps:[NaN,0,0,0,0]}]){
    assert.throws(()=>checked(invalid))
  }
  for(const [,text,steps,finish] of samples){
    assert.ok(requestBody(text))
    assert.notDeepEqual(preview(base,{steps,finish}),base)
  }
})
