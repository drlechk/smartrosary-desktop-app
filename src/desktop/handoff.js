// Device objects never leave the renderer. Hand off only a live, explicitly
// chosen device, on an Installer gesture. Web Serial requires exclusive access.
function handoff(dashboard) {
  let selected, transferring = false;
  const connected = () => dashboard.document.getElementById('connectBtn');
  const live = (kind, device) => kind === 'USB' ? !!device.readable : !!device.gatt?.connected;
  const kind = () => selected && connected()?.dataset.connected === 'true' &&
    live(selected.kind,selected.device) ? selected.kind : null;

  function install(frame, isDashboard) {
    for (const [transport,api,method] of [['USB','serial','requestPort'],['Bluetooth','bluetooth','requestDevice']]) {
      const adapter = frame.navigator[api];
      if (!adapter?.[method]) continue;
      const request = adapter[method].bind(adapter);
      adapter[method] = async options => {
        if (transferring) throw new DOMException('Transfer in progress','InvalidStateError');
        if (isDashboard) {
          const device = await request(options);
          selected = {kind:transport,device};
          return device;
        }
        if (!kind()) return request(options);
        if (!frame.navigator.userActivation.isActive)
          throw new DOMException('Select the installation action again','NotAllowedError');
        const button = connected();
        if (button.disabled || dashboard.document.querySelector('#globalProg:not([hidden]):not(.idle),dialog[open]'))
          throw new DOMException('Dashboard transfer in progress','InvalidStateError');
        const prior = selected;
        transferring = true;
        try {
          // The normal disconnect path releases the serial reader/writer,
          // stops BLE polling and revokes WebMCP before the installer connects.
          button.click();
          for (let i=0;i<200;i++) {
            if (button.dataset.connected === 'false' && !button.disabled && !live(prior.kind,prior.device)) {
              selected = null;
              if (prior.kind === transport) return prior.device;
              return request(options);
            }
            await new Promise(resolve=>setTimeout(resolve,50));
          }
          throw new DOMException('Dashboard disconnect timed out','TimeoutError');
        } finally { transferring=false; }
      };
    }
  }
  // The pagehide event alone cannot keep an Electron renderer alive for X.
  // Let the Dashboard stop its own timers and revoke its WebMCP session first.
  async function release() {
    const port = selected?.kind === 'USB' && selected.device;
    if (!port || !port.readable || transferring) return;
    const button = connected();
    if (!button) return;
    transferring = true;
    try {
      let requested = false;
      for (let i=0; i<60 && port.readable; i++) {
        if (!requested && !button.disabled && button.dataset.connected === 'true') {
          requested = true;
          button.click();
        }
        await new Promise(resolve=>setTimeout(resolve,50));
      }
    } finally { transferring=false; }
  }
  install(dashboard,true);
  return {kind, release, session:()=>selected, attach:frame=>install(frame,false)};
}
if (typeof module !== 'undefined') module.exports = handoff;
