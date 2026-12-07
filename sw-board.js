/* 항상 최신 파일을 먼저 받아오고, 인터넷이 끊겼을 때만 저장본을 보여줌 */
self.addEventListener("install",function(){self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil(self.clients.claim())});
self.addEventListener("fetch",function(e){
  var r=e.request;
  if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r).then(function(res){
    var c=res.clone();caches.open("board-v1").then(function(ca){ca.put(r,c)}).catch(function(){});
    return res;
  }).catch(function(){return caches.match(r)}));
});
