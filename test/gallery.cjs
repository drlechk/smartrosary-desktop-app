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
  if(!el('intentionsCard').classList.contains('sr-inactive')){
    const examples={
      de:['Für den Frieden','Für die Kranken'],en:['For peace','For the sick'],
      pl:['O pokój','Za chorych'],es:['Por la paz','Por los enfermos'],
      fr:['Pour la paix','Pour les malades'],pt:['Pela paz','Pelos doentes']
    };
    if(!window.galleryPlanner){
      const {initIntentions}=await import('./js/intentions.js');
      const {initPrayerWallpapers}=await import('./js/prayer-wallpapers.js');
      const encode=v=>new TextEncoder().encode(JSON.stringify(v));
      const names=()=>examples[document.documentElement.lang]||examples.en;
      let slot=0;
      const client={
        consentOk:true,chUi:{},chCtrl:{},waitReady:async()=>{},
        chIntentions:{readValue:async()=>encode({present:true,count:2,auto:true,selected:1,hideExpired:false,visible:2})},
        chIntentEntry:{writeValue:async b=>{slot=b[0];},readValue:async()=>encode({index:slot,present:true,
          title:names()[slot],desc:names()[slot],start:Date.UTC(2026,11+slot,1)/1000,end:Date.UTC(2027,slot,1)/1000-1,set:slot+1,part:slot+1})},
        requestUiCommand:async(cmd,{page})=>({ok:true,page,enabled:true,intentionCount:2,overridePages:0,
          tokens:['1','2'],titles:names(),files:page===5?['','']:Array(7).fill('')})
      };
      const backgrounds=initPrayerWallpapers(client,()=>[],()=>({presets:[]}));
      window.galleryPlanner=initIntentions({client,backgrounds,setStatus(){},getDeviceLanguage:()=>document.documentElement.lang});

      await backgrounds.load();
    }
    window.galleryPlanner.onConnected();
    if(!await window.galleryPlanner.refresh({silent:true}))throw Error('Missing sample schedule');
    el('intentionsTable').querySelector('.intentions-toggle').click();
    window.scrollTo(0,0);
  }
  el('wpCard').classList.remove('wp-muted');
  window.galleryLive.settings(settings);
  window.galleryLive.metrics({soc:82,rtc});
  await document.fonts.ready;
  if(!el('liveView').hidden && el('liveWallpaper').src)await el('liveWallpaper').decode();
  return [el('valDevice').textContent,el('valHW').textContent,lang];
};
