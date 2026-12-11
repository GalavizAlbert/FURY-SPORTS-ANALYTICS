import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../fury-config.js';
const $=id=>document.getElementById(id), client=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const api=SUPABASE_URL+'/functions/v1/fury-push';
let session=null,settings=null,reg=null;
const supports=window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
$('platform').textContent=ios&&!standalone?'On iPhone: open FURY in Safari, tap Share → Add to Home Screen, then open the FURY icon and return here.':supports?'Tap Enable notifications to subscribe this device.':'Push is not available in this browser or context.';
function status(t){$('status').textContent=t}
async function request(action,extra={}){
 const {data}=await client.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Sign in first.');
 const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+token},body:JSON.stringify({action,...extra})});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Request failed ('+r.status+')');return j;
}
function keyBytes(s){const b=atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
async function load(){
 const {data}=await client.auth.getSession();session=data.session;settings=null;
 $('account').textContent=session?'Signed in as '+(session.user.email||'FURY member'):'Sign in with your FURY account.';
 $('login').hidden=!!session;$('admin').hidden=true;$('enable').disabled=true;$('disable').disabled=true;
 if(!session)return;
 try{
 settings=await request('config');$('admin').hidden=!settings.admin;
 if(!supports||ios&&!standalone)return;
 reg=await navigator.serviceWorker.getRegistration();if(!reg?.active){status('Open the FURY Home Screen app first, then return here. No active service worker found.');return}
 const sub=await reg.pushManager.getSubscription();$('enable').disabled=false;$('disable').disabled=!sub;
 status(sub?'A browser subscription exists. Tap Enable to confirm it is registered to your FURY account.':'Not subscribed on this device.');
 }catch(e){status(e.message)}
}
$('login').onsubmit=async e=>{e.preventDefault();const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});$('password').value='';if(error)status(error.message);else await load()};
$('enable').onclick=async()=>{
 $('enable').disabled=true;
 try{
  // Permission request occurs directly in a click event (required by iOS).
  const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Notification permission was not granted. Check device settings.');
  let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(settings.publicKey)});
  await request('subscribe',{subscription:sub.toJSON()});status('Notifications enabled on this device.');$('disable').disabled=false;
 }catch(e){status(e.message)}finally{$('enable').disabled=false}
};
$('disable').onclick=async()=>{try{const sub=await reg.pushManager.getSubscription();if(sub){await request('unsubscribe',{endpoint:sub.endpoint});await sub.unsubscribe()}$('disable').disabled=true;status('Notifications disabled on this device.')}catch(e){status(e.message)}};
function preview(){$('previewTitle').textContent=$('title').value;$('previewBody').textContent=$('body').value;$('sendButton').textContent=$('audience').value==='all'?'Send to all subscribers':'Send test notification'}
for(const id of ['title','body','audience'])$(id).addEventListener('input',preview);preview();
$('send').onsubmit=async e=>{e.preventDefault();const all=$('audience').value==='all';if(all&&!confirm('Send this notification to ALL opted-in FURY devices?'))return;
 $('sendButton').disabled=true;$('result').textContent='Sending…';
 try{const r=await request('send',{title:$('title').value,body:$('body').value,destination:$('destination').value,audience:$('audience').value});$('result').textContent='Push services accepted '+r.accepted+' / '+r.attempted+' devices. Expired: '+r.expired+' · Failed: '+r.failed+'. Delivery to the screen is controlled by the device.';}
 catch(e){$('result').textContent=e.message}finally{$('sendButton').disabled=false}};
window.addEventListener('storage',()=>{void load()});void load();
