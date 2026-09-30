import app from './app.js'

const port = Number(process.env.PORT ?? 3001)
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`PLAN-BA API listening on http://0.0.0.0:${port}`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)))
}
