// Read only explicitly selected pilot files. No data leaves this process.
const fs=require('node:fs')
const {summarize}=require('../dist/study')
const paths=process.argv.slice(2)
try{
 if(!paths.length)throw Error('Usage: node experiments/analyse.js session1.json [session2.json ...]')
 const records=paths.map(path=>{
   const stat=fs.statSync(path)
   if(!stat.isFile()||stat.size>32000)throw Error('Select completed study JSON files up to 32 KB each.')
   try{return JSON.parse(fs.readFileSync(path,'utf8'))}
   catch{throw Error('Cannot read a study JSON file.')}
 })
 console.log(JSON.stringify(summarize(records),null,2))
}catch(e){
 console.error(e.message)
 process.exitCode=1
}
