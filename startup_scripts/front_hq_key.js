if (typeof KeyBindEvents !== 'undefined' && Platform.isLoaded('kubeui')) {
  KeyBindEvents.registry(event => {
    event.register('front_open_headquarters', 'KEY_HOME').inGame()
  })
}
