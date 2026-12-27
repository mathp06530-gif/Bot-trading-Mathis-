const { contextBridge } = require("electron")

contextBridge.exposeInMainWorld("superFusion", {
  desktop: true,
  platform: process.platform,
})
