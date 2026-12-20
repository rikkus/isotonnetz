// Produce a static, self-contained deployment of the demo and its engine.
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const source=fileURLToPath(new URL('.',import.meta.url))
const engine=fileURLToPath(new URL('../engine/',import.meta.url))
const output=join(source,'dist')
await mkdir(join(output,'engine'),{recursive:true})

for(const name of ['index.html','style.css','icon.svg','LICENSE']){
  await copyFile(join(source,name),join(output,name))
}
for(const name of ['main.js','art.js','world.js','torus.js','torus-state.js']){
  const contents=await readFile(join(source,name),'utf8')
  await writeFile(join(output,name),contents.replaceAll('../engine/index.js','./engine/index.js'))
}
for(const name of ['index.js','tonnetz.js','mapping.js','arpeggio.js','rhythm.js','tempo.js','music.js','LICENSE']){
  await copyFile(join(engine,name),join(output,'engine',name))
}
console.log('Demo built in '+output)
