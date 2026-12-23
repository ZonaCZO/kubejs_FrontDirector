StartupEvents.registry('item', event => {
  event.create('kubejs:military_supply_crate')
    .displayName('Ящик военных припасов')
    .maxStackSize(16)
    .rarity('uncommon')
})
