import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const project = resolve(process.argv[2])
const require = createRequire(resolve(project, 'package.json'))
const { Box3 } = require('three')
const { innerRefuge } = await import(pathToFileURL(resolve(project, 'src/architecture.ts')).href)
const measurements = {}
for (const stage of ['hold', 'shell', 'tower']) {
  const model = innerRefuge(stage)
  const { min, max } = new Box3().setFromObject(model, true)
  const round = (n) => Math.round(n * 100) / 100
  measurements[stage] = {
    height: round(max.y - min.y),
    width: round(max.x - min.x),
    depth: round(max.z - min.z),
    base: round(min.y),
  }
}
console.log(JSON.stringify(measurements, null, 2))
