const builtInSites = ['https://chatgpt.com','https://gemini.google.com','https://grok.com'];
function chatOrigin(link) {
  const url=new URL(link);
  if(url.protocol!=='https:'||url.username||url.password||url.hostname.includes('*'))throw Error('Enter one HTTPS site address without credentials or wildcards.');
  return url.origin;
}
async function allowedSite(origin) {
  if(builtInSites.includes(origin))return true;
  const data=await chrome.storage.local.get('allowedChatSites');
  return (data.allowedChatSites||[]).includes(origin);
}
