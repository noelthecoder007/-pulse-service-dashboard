import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {clean} from './metrics.mjs'

const read = file => readFileSync(new URL(file, import.meta.url))
const routes = new Map([
  ['/', ['text/html', read('index.html')]],
  ['/style.css', ['text/css', read('style.css')]],
  ['/app.mjs', ['text/javascript', read('app.mjs')]],
  ['/metrics.mjs', ['text/javascript', read('metrics.mjs')]],
  ['/api/usage', ['application/json', JSON.stringify(clean(JSON.parse(read('service-usage.json'))))]]
])
const port = Number(process.env.PORT || 5000)
createServer((req,res) => {
  const route = routes.get(req.url.split('?')[0])
  if (!route) return res.writeHead(404).end('Not found')
  res.writeHead(200, {'Content-Type': route[0] + '; charset=utf-8'})
  res.end(route[1])
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
