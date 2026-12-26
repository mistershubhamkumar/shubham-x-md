require('./lib/paircode')
require('./lib/sessionapi')
const { Client, logger } = require('./lib/client')
const { DATABASE, VERSION } = require('./config')
const { stopInstance } = require('./lib/pm2')

// QR wala koi zikr log me na aaye
const _loggerInfo = logger.info.bind(logger)
logger.info = (...args) => {
  const text = args
    .map((a) => (typeof a === 'string' ? a : (a && (a.msg || a.message)) || ''))
    .join(' ')
  if (/generating qr/i.test(text)) return
  return _loggerInfo(...args)
}
const _loggerError = logger.error.bind(logger)
logger.error = (...args) => {
  const text = args
    .map((a) => (typeof a === 'string' ? a : (a && (a.message || a.msg)) || ''))
    .join(' ')
  if (/qr refs attempts ended/i.test(text)) return
  return _loggerError(...args)
}

const start = async () => {
  logger.info(`Shubham Md Lite ${VERSION}`)

  try {
    await DATABASE.authenticate({ retry: { max: 3 } })
  } catch (error) {
    logger.error({
      msg: 'Database connection failed',
      error: error.message,
      url: process.env.DATABASE_URL,
    })
    return stopInstance()
  }

  const bot = new Client()

  try {
    await bot.connect()
  } catch (error) {
    logger.error({ msg: 'Bot client failed to start', error: error.message })
  }

  return bot
}

const shutdown = async (bot) => {
  try {
    if (bot) await bot.close()
    await DATABASE.close()
    process.exit(0)
  } catch (error) {
    logger.error({ msg: 'Error during shutdown', error: error.message })
    process.exit(1)
  }
}

const init = async () => {
  const bot = await start()

  process.on('SIGINT', () => shutdown(bot))
  process.on('SIGTERM', () => shutdown(bot))
}

init()
