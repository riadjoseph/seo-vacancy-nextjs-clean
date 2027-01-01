// Pages exist as HTML and as Markdown at the same address, so their Vary header has to name "Accept". Next.js writes
// its own list over anything set in the middleware or next.config.ts, and has no setting for it: "Accept" is added at
// the moment it writes that list. If a future version writes it differently, this simply does nothing.
import { ServerResponse } from 'node:http'

const setHeader = ServerResponse.prototype.setHeader

ServerResponse.prototype.setHeader = function (name, value) {
  const addAccept = name === 'Vary' && typeof value === 'string' && value.startsWith('rsc, ') && !/, Accept(,|$)/.test(value)
  return setHeader.call(this, name, addAccept ? `${value}, Accept` : value)
}
