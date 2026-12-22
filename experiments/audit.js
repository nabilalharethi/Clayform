/*
 * Replay an exported session locally. No network or third-party packages.
 * Model.info uses probability of the left option before the vote.
 */
'use strict'
const fs = require('node:fs')
const {Model, colors, axes} = require('../dist/model')
const valid = a => Array.isArray(a) && a.length === 6 &&
  a.slice(0,5).every(n => Number.isFinite(n) && n >= 0 && n <= 1) &&
  Number.isInteger(a[5]) && a[5] >= 0 && a[5] < 6
function audit(data) {
  if (data.version !== 1 || !Array.isArray(data.log)) throw Error('Expected a Clayform v1 session')
  const m = new Model()
  const choices = []
  let skips = 0
  for (const {pair,vote,original,focus} of data.log) {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(valid) ||
        ![0,1,null].includes(vote)) throw Error('Invalid comparison')
    if (vote === null) { skips++; continue }
    const before = m.info(pair)
    m.vote(pair[vote],pair[1-vote])
    choices.push({
      selected:'AB'[vote], manualAxis:focus == null ? null : [...axes,'Finish'][focus],
      corrected:original != null && original !== vote,
      chanceOfA:before.p, informationBits:before.bits, estimate:m.summary().form
    })
  }
  const estimate = m.summary().form
  const difference = data.suggestion?.form?.map((v,i)=>Math.abs(v-estimate[i]))
  const manual = data.manual
  if (manual != null && !valid(manual)) throw Error('Invalid manual design')
  const more = data.test
  return {
    choices, skips, finalEstimate:estimate, finish:colors[estimate[5]][0],
    matchesExport:difference?.length === 6 && difference.every(v => v < 1e-8),
    blindSelection:!more ? 'pending' : more.skip ? 'skipped' :
      more.vote === more.trial ? 'model' : 'random',
    manualDifference:manual ? Object.fromEntries(axes.map((name,j)=>[name,manual[j]-estimate[j]])) : null,
    finishChanged:manual ? manual[5] !== estimate[5] : null
  }
}
if (require.main === module) {
  if (!process.argv[2]) throw Error('Usage: node experiments/audit.js path/to/session.json')
  console.log(JSON.stringify(audit(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2))
}
module.exports=audit
