// Shubham Md Lite — apni session website se session lena
//
// config.env me:
//   SESSION_API=https://aapki-session-site.onrender.com
//   SESSION_ID=<website se mila id>
//
// Bot ka code session yahan se leta hai:
//   https://api.levanter.site/json/<SESSION_ID>/qwertyuiopop
// Is file me SESSION_API set ho to wo URL aapki site ka ho jata hai:
//   <SESSION_API>/json/<SESSION_ID>/qwertyuiopop

const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')

try {
  const envPath = path.join(ROOT, 'config.env')
  if (fs.existsSync(envPath)) require('dotenv').config({ path: envPath })
} catch (err) {}

const base = (process.env.SESSION_API || '').trim().replace(/\/+$/, '')

if (base) {
  try {
    const auth = require('./auth')

    if (typeof auth.initAuthSys === 'function' && !auth.__shubhamSessionPatched) {
      auth.__shubhamSessionPatched = true

      const original = auth.initAuthSys
      auth.initAuthSys = function (url) {
        if (typeof url === 'string' && url.includes('api.levanter.site')) {
          url = url.replace('https://api.levanter.site', base)
        }
        return original.apply(this, arguments)
      }

      console.log('[sessionapi] session URL set: ' + base)
    }
  } catch (err) {
    console.log('[sessionapi] auth patch nahi hua: ' + err.message)
  }
}
