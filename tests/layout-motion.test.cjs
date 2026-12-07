const {test}=require('node:test')
const assert=require('node:assert/strict')
const ts=require('typescript')
const fs=require('node:fs')
const path=require('node:path')
const mod={exports:{}}
const source=fs.readFileSync(path.join(__dirname,'../src/layoutMotion.ts'),'utf8')
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
new Function('module','exports',outputText)(mod,mod.exports)
const {movement}=mod.exports
test('reordering translates each keyed row from its old position to the new position',()=>{
  assert.deepEqual(movement({x:0,y:0},{x:0,y:72}),{x:0,y:-72})
  assert.deepEqual(movement({x:0,y:72},{x:0,y:0}),{x:0,y:72})
})
test('unchanged rows and subpixel layout noise do not animate',()=>{
  assert.equal(movement({x:0,y:72},{x:0,y:72}),null)
  assert.equal(movement({x:.1,y:72.2},{x:.2,y:72.4}),null)
})
test('interrupted motion starts from the current visible position, not the old target',()=>{
  assert.deepEqual(movement({x:0,y:35},{x:0,y:0}),{x:0,y:35})
  assert.deepEqual(movement({x:10,y:20},{x:30,y:60}),{x:-20,y:-40})
})
