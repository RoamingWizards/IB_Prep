// The bridges between the page and the main process: saving drafts before the window closes, and the optional AI
// features (electron/ai.mjs). The page can ask for an AI reply and receive its text; it can never read the stored API key.
const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("ibprepApp", {
  /** Registers the page's "save everything now" function; the main process calls it before the window closes. */
  onFlushRequest: (fn) => {
    ipcRenderer.removeAllListeners("app:flush")
    ipcRenderer.on("app:flush", async () => {
      try {
        await fn()
      } finally {
        ipcRenderer.send("app:flushed")
      }
    })
  },
})

contextBridge.exposeInMainWorld("ibprepAI", {
  status: () => ipcRenderer.invoke("ai:status"),
  configure: (patch) => ipcRenderer.invoke("ai:configure", patch),
  setKey: (provider, key) => ipcRenderer.invoke("ai:set-key", { provider, key }),
  clearKey: (provider) => ipcRenderer.invoke("ai:clear-key", provider),
  /** Starts a request. onText receives the reply as it is written; the promise resolves with the result. */
  run: (id, request, onText) => {
    const listener = (_event, message) => {
      if (message && message.id === id) onText(message.text)
    }
    ipcRenderer.on("ai:text", listener)
    return ipcRenderer.invoke("ai:run", { ...request, id }).finally(() => ipcRenderer.removeListener("ai:text", listener))
  },
  cancel: (id) => ipcRenderer.invoke("ai:cancel", id),
})
