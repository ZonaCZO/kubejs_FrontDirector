// priority: 1000
// 86 State v0.3.1 — server-scope registry. Recreated on every script reload.
var state86Factories = Object.create(null)
var state86Runtime = null
var state86RegistryError = null
function state86Register(id, factory) {
  if (Object.prototype.hasOwnProperty.call(state86Factories, id)) {
    state86RegistryError = 'duplicate module: '+id
    throw Error('[86 State] '+state86RegistryError)
  }
  if (typeof factory !== 'function') {
    state86RegistryError = 'invalid module: '+id
    throw Error('[86 State] '+state86RegistryError)
  }
  state86Factories[id] = factory
}
state86Register('00_core', function(S86) {
  S86.version = '0.8.1'

  S86.status = 'pending'

  S86.failure = ''

  S86.config = null

  S86.root = 'kubejs/config/state/'

  S86.moduleNames = ['administration', 'population', 'politics', 'economy', 'occupation', 'factions', 'diplomacy', 'events']

  S86.profileNames = ['economical', 'standard', 'detailed']

  S86.reply = function(context, message) {
    context.source.sendSystemMessage(Text.of(message))
  }

  S86.own = function(o,k){return Object.prototype.hasOwnProperty.call(o,k)}

  S86.idOf = function(s){s=String(s||'');if(!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(s)||['constructor','prototype','__proto__','tostring','valueof'].indexOf(s)>=0)throw Error('invalid id');return s}

  S86.uuidOf = function(v){var s=String(v||'').toLowerCase();if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s))throw Error('invalid UUID');return s}

  S86.labelOf = function(v){var s=String(v||'').trim();if(!s||s.length>80||/[\x00-\x1f\x7f]/.test(s))throw Error('name must be 1..80 characters');return s}

  S86.intArg = function(v,min,max){if(!/^-?\d+$/.test(String(v)))throw Error('integer required');return S86.number(Number(v),min,max,true,'argument')}
})
