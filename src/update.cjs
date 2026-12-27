'use strict';

const feed='https://drlechk.github.io/smartrosary-desktop-app/latest.json';
function version(value) {
  if(typeof value!=='string' || value.length>32 ||
     !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)) return;
  const parts=value.split('.').map(Number);
  if(parts.every(Number.isSafeInteger)) return parts;
}

// Pages publishes only the version of the latest complete stable download set.
// Neither device details nor the installed version are sent to the server.
async function checkUpdate(current,request=fetch) {
  try {
    const installed=version(current);
    if(!installed) return null;
    const response=await request(feed,{signal:AbortSignal.timeout(4500),redirect:'error',credentials:'omit'});
    if(!response.ok) return null;
    const latest=(await response.json())?.version;
    const candidate=version(latest);
    if(!candidate) return null;
    const index=candidate.findIndex((part,i)=>part!==installed[i]);
    return index>=0 && candidate[index]>installed[index] ? latest : null;
  } catch {
    return null;
  }
}
module.exports={checkUpdate};
