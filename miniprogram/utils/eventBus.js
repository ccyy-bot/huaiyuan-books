const events = {}

function on(event, callback) {
  if (!events[event]) {
    events[event] = []
  }
  events[event].push(callback)
}

function emit(event, data) {
  const callbacks = events[event]
  if (callbacks) {
    callbacks.forEach(cb => cb(data))
  }
}

function off(event, callback) {
  const callbacks = events[event]
  if (callbacks) {
    events[event] = callbacks.filter(cb => cb !== callback)
  }
}

module.exports = { on, emit, off }