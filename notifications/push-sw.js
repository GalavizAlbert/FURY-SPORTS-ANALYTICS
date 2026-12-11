// Import into the existing service worker, not a second service worker.
self.addEventListener('push', event => {
  let p={};try{p=event.data?.json()||{}}catch{}
  if(p.app!=='fury-push')return; // leave unrelated push messages to existing handlers
  const url=new URL(typeof p.path==='string'?p.path:'./index.html',self.registration.scope);
  const target=url.origin===self.location.origin?url.href:new URL('analytics.html',self.registration.scope).href;
  event.waitUntil(self.registration.showNotification(String(p.title||'FURY Sports AI').slice(0,80),{
    body:String(p.body||'Open FURY for the latest predictions.').slice(0,200),
    data:{app:'fury-push',url:target},tag:p.tag||'fury-'+Date.now()
  }));
});
self.addEventListener('notificationclick', event=>{
  if(event.notification.data?.app!=='fury-push')return;
  event.notification.close();
  const url=new URL(event.notification.data.url,self.registration.scope);
  if(url.origin!==self.location.origin)return;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const existing=windows.find(w=>w.url===url.href);
    if(existing)await existing.focus();else await self.clients.openWindow(url.href);
  })());
});
