chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'openPopup') {
    chrome.action.openPopup() // Opens the popup programmatically
  }
  
  if (message.action === 'reloadStorage') {
    // Forward the message to all content scripts
    chrome.tabs.query({ url: "https://leetcode.com/problems/*" }, (tabs) => {
      tabs.forEach((tab) => {
        if (tab.id) {
          chrome.tabs.sendMessage(tab.id, { action: 'reloadStorage' }).catch(() => {
            // Silently handle error
          })
        }
      })
    })
  }
})
