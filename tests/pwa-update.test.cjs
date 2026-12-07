const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname, '../src/pwaUpdate.ts'), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
const mod = { exports: {} }
new Function('module', 'exports', outputText)(mod, mod.exports)
const { checkForPwaUpdate, activatePwaUpdate } = mod.exports

class Worker extends EventTarget {
  state = 'installing'
  messages = []
  transition(state) { this.state = state; this.dispatchEvent(new Event('statechange')) }
  postMessage(message) { this.messages.push(message) }
}
class Registration extends EventTarget {
  waiting = null
  installing = null
  calls = 0
  async update() { this.calls++ }
}
test('unchanged registration reports current and checks the server', async () => {
  const reg = new Registration()
  assert.equal(await checkForPwaUpdate(reg), false)
  assert.equal(reg.calls, 1)
})
test('already waiting update is available even without another network request', async () => {
  const reg = new Registration()
  reg.waiting = new Worker()
  assert.equal(await checkForPwaUpdate(reg), true)
  assert.equal(reg.calls, 0)
})
test('manual check waits for installation before reporting an update', async () => {
  const reg = new Registration()
  const worker = new Worker()
  reg.update = async () => {
    reg.installing = worker
    reg.dispatchEvent(new Event('updatefound'))
  }
  let done = false
  const result = checkForPwaUpdate(reg).then(value => { done = true; return value })
  await Promise.resolve()
  assert.equal(done, false)
  reg.installing = null
  reg.waiting = worker
  worker.transition('installed')
  assert.equal(await result, true)
  assert.deepEqual(worker.messages, [])
})
test('initial install is not an update; a rejected check is not up to date', async () => {
  const reg = new Registration()
  reg.installing = new Worker()
  const initial = reg.installing
  const result = checkForPwaUpdate(reg)
  reg.installing = null
  initial.transition('activated')
  assert.equal(await result, false)
  reg.update = async () => { throw new Error('offline') }
  await assert.rejects(checkForPwaUpdate(reg), /offline/)
})
test('failed install rejects rather than saying current', async () => {
  const reg = new Registration()
  const worker = new Worker()
  reg.installing = worker
  const result = checkForPwaUpdate(reg)
  worker.transition('redundant')
  await assert.rejects(result, /instalar/)
})
test('activation sends SKIP_WAITING and waits for the correct controller', async () => {
  const worker = new Worker()
  worker.state = 'installed'
  const container = new EventTarget()
  container.controller = new Worker()
  let done = false
  const result = activatePwaUpdate(worker, container).then(() => { done = true })
  assert.deepEqual(worker.messages, [{ type: 'SKIP_WAITING' }])
  worker.transition('activated')
  container.dispatchEvent(new Event('controllerchange'))
  await Promise.resolve()
  assert.equal(done, false)
  container.controller = worker
  container.dispatchEvent(new Event('controllerchange'))
  await result
  assert.equal(done, true)
})
test('activation failure rejects without authorizing reload', async () => {
  const worker = new Worker()
  const container = new EventTarget()
  container.controller = null
  const result = activatePwaUpdate(worker, container)
  worker.transition('redundant')
  await assert.rejects(result, /disponible/)
})
