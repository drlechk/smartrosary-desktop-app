// Only loaded by the unpackaged Electron smoke profile. Simulate consented
// portrait hardware. No host peripherals, personal settings or network access.
module.exports = async function connected() {
  const ui=await import('./js/ui.js');
  const el=id=>document.getElementById(id);
  const lang=document.documentElement.lang;
  const settings={hardwareId:'esp32-s3-touch-amoled-1-8-portrait',device:'Lech',
    fwVersion:'2.20',audio:{voice:'demo',enabled:true,volume:85},feedbackMode:'audio',
    feedbackVolume:25,haptic:true,display:{brightness:60},shutdownTimer:-1,fmt:0,
    wallpaper:{imageIndex:0,brightness:70},mystery:{beadIndex:19,pos:1,part:2}};
  if(!window.galleryLive){
    (await import('./js/history.js')).initHistory();
    const {initLiveView}=await import('./js/live-view.js');
    const peer={device:{gatt:{connected:true}},consentOk:true,watchUiState:()=>null};
    window.galleryLive=initLiveView(peer,()=>document.documentElement.lang,()=>false,()=>({
      deviceFiles:[{name:'fatima.bin'}],presets:[{id:'fatima',fullUrl:'/dashboard/presets/fatima.png'}]
    }));
    window.galleryLive.ready();
  }
  el('connectBtn').dataset.connected='true';
  ui.setLang(lang);
  document.dispatchEvent(new CustomEvent('sr-hardware',{detail:settings.hardwareId}));
  const image=new Image();
  image.src='/dashboard/presets/guadalupe.png';
  await image.decode();
  const canvas=el('wpCanvas');
  canvas.width=368;
  canvas.height=448;
  canvas.closest('.rosary-stage').dataset.shape='portrait';
  const scale=Math.max(368/image.width,448/image.height);
  canvas.getContext('2d').drawImage(image,(368-image.width*scale)/2,(448-image.height*scale)/2,image.width*scale,image.height*scale);
  const ring=Chart.getChart(el('donutSets'));
  ring.data.datasets[0].data=[0,7,5,7,6,4,3];
  ring.update('none');
  const parts=Chart.getChart(el('partsChart'));
  parts.data.datasets.forEach(row=>row.data=row.data.map((_,i)=>[0,7,5,7,6][i]||0));
  parts.update('none');
  const rtc=new Date(2026,11,26,12,30).getTime()/1000;
  ui.updateFromJson({jsSettings:settings,jsStats:{soc:82,rtc,totals:{beads:1475,decades:125,rosaries:25,chaplets:4,peaceRosaries:3},
    durations:{avgRosaryMs:1220000,avgBeadMs:14800,avgDecadeMs:223000,avgChapletMs:580000,avgPeaceRosaryMs:384000,
      totalBeadMs:21830000,totalDecadeMs:27875000,totalRosaryMs:30500000,totalChapletMs:2320000,totalPeaceRosaryMs:1152000}}});
  ui.updateConnectionMetrics({status:{soc:82,rtc},rssi:-47});
  el('valLastMystery').textContent='II';
  el('debugPanel')?.setAttribute('hidden','');
  el('dbgShowBtn').style.display='none';
  el('status').textContent='';
  for(const id of ['refreshBtn','backupAllBtn','restoreAllBtn','resetAllBtn'])el(id).disabled=false;
  for(const id of ['liveSD','liveMuted','speakerMuted'])el(id).hidden=false;
  el('intentionsEditor').open=true;
  el('wpCard').classList.remove('wp-muted');
  window.galleryLive.settings(settings);
  window.galleryLive.metrics({soc:82,rtc});
  await document.fonts.ready;
  if(!el('liveView').hidden && el('liveWallpaper').src)await el('liveWallpaper').decode();
  return [el('valDevice').textContent,el('valHW').textContent,lang];
};
