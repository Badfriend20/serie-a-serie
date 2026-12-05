const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const path = require('node:path')
const cache = {}
function load(name) {
  if (cache[name]) return cache[name].exports
  const module = { exports: {} }
  cache[name] = module
  const source = fs.readFileSync(path.join(__dirname, '../src', name + '.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  new Function('require', 'module', 'exports', outputText)(name => load(name.replace('./', '')), module, module.exports)
  return module.exports
}
const { getTrainingGroups, getRestAfterSet, getRoutineProgress, parseBackup, createBackup, pruneBlocks } = load('model')
const a = { id: 'a', exerciseId: 'A', sets: 3, restSeconds: 120 }
const b = { id: 'b', exerciseId: 'B', sets: 2 }
const c = { id: 'c', exerciseId: 'C', sets: 2 }
const routine = { id: 'r', name: 'Rutina', grouped: true, entries: [a, c, b],
  blocks: [{ id: 'g', name: 'Bloque', entryIds: ['a', 'b'], restMode: 'round', restSeconds: 60 }] }
test('groups preserve entry IDs and individual mode preserves the original order', () => {
  assert.deepEqual(getTrainingGroups(routine).map(group => group.entries.map(entry => entry.id)), [['a','b'],['c']])
  assert.deepEqual(getTrainingGroups(routine, false).map(group => group.entries.map(entry => entry.id)), [['a'],['c'],['b']])
  assert.deepEqual(getRoutineProgress(routine, { a: [true] }), getRoutineProgress({ ...routine, grouped: false }, { a: [true] }))
})
test('round mode waits for all applicable members, including unequal set counts', () => {
  assert.equal(getRestAfterSet(routine, a, 0, { a: [true] }), null)
  assert.equal(getRestAfterSet(routine, b, 0, { a: [true], b: [true] }), 60)
  assert.equal(getRestAfterSet(routine, a, 2, { a: [true,true,true], b: [true,true] }), 60)
  assert.equal(getRestAfterSet(routine, c, 1, { a: [true,true,true], b: [true,true], c: [true,true] }), null)
})
test('individual, each, none and one-member blocks', () => {
  assert.equal(getRestAfterSet({ ...routine, grouped: false }, a, 0, { a: [true] }), 120)
  assert.equal(getRestAfterSet({ ...routine, blocks: [{ ...routine.blocks[0], restMode: 'each' }] }, a, 0, { a: [true] }), 120)
  assert.equal(getRestAfterSet({ ...routine, blocks: [{ ...routine.blocks[0], restMode: 'none' }] }, a, 0, { a: [true] }), null)
  assert.equal(getRestAfterSet(pruneBlocks({ ...routine, entries: [a,c] }), a, 0, { a: [true] }), 120)
})
test('backup round trip and legacy backups preserve marks, weights and optional groups', () => {
  const data = { exercises: ['A','B','C'].map(id => ({ id, name: id })), routines: [routine],
    completed: { a: [true,false,false] }, weightsKg: { a: 20 }, mode: 'dark', accent: 'mint' }
  const settings = { timerEnabled: true, weightUnit: 'lb', restAlerts: true }
  const backup = createBackup(data, settings)
  assert.deepEqual(parseBackup(backup).data, data)
  const { blocks, grouped, ...legacyRoutine } = routine
  assert.deepEqual(parseBackup(createBackup({ ...data, routines: [legacyRoutine] }, settings)).data.routines, [legacyRoutine])
  assert.throws(() => parseBackup(createBackup({ ...data, routines: [{ ...routine, blocks: [{ ...routine.blocks[0], entryIds: ['a','a'] }] }] }, settings)))
})
