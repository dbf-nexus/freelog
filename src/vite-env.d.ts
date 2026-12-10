declare const __APP_VERSION__: string

interface Window {
  umami?: { track: (eventName: string) => unknown }
}
