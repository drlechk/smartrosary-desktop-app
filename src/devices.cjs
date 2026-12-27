// One outstanding Chromium chooser per window. Never persist or auto-select an ID.
function devices(session, ipc, trusted, onPort = ()=>{}) {
  const pending = new Map();
  let sequence = 0;
  function finish(sender, id = '') {
    const request = pending.get(sender);
    if (!request) return;
    pending.delete(sender);
    clearTimeout(request.timer);
    if (!sender.isDestroyed()) sender.send('chooser-close');
    if (id && request.kind==='USB') onPort(sender,request.items.get(id));
    request.callback(id);
  }
  function update(sender) {
    const request = pending.get(sender);
    const rows = [...request.items.values()].map(item => request.kind==='USB' ? label(item) : item);
    request.token = ++sequence;
    sender.send('chooser', request.kind, request.token, rows);
  }
  function begin(sender, kind, callback) {
    if (!trusted(sender) || pending.has(sender)) {
      callback('');
      return;
    }
    const timer = setTimeout(() => finish(sender), 90000);
    const request = {kind, callback, timer, items:new Map()};
    pending.set(sender, request);
    return request;
  }
  function label(port) {
    return [port.displayName,port.portName].filter(Boolean).join(' · ') || 'USB';
  }
  session.on('select-serial-port', (event, ports, sender, callback) => {
    event.preventDefault();
    const request = begin(sender,'USB',callback);
    if (!request) return;
    for (const port of ports) request.items.set(port.portId, port);
    update(sender);
  });
  for (const action of ['added','removed']) {
    session.on('serial-port-'+action, (_event, port, sender) => {
      const request = pending.get(sender);
      if (request?.kind !== 'USB') return;
      if (action === 'added') request.items.set(port.portId, port);
      else request.items.delete(port.portId);
      update(sender);
    });
  }
  ipc.on('choose', ({sender}, token, index) => {
    const request = pending.get(sender);
    if (!request || token !== request.token || !Number.isInteger(index)) return;
    if (index === -1) return finish(sender);
    const id = [...request.items.keys()][index];
    if (id && trusted(sender)) finish(sender,id);
  });
  return sender => {
    sender.on('select-bluetooth-device', (event, list, callback) => {
      event.preventDefault();
      const request = pending.get(sender) ?? begin(sender,'Bluetooth',callback);
      if (!request) return;
      if (request.kind !== 'Bluetooth') return callback('');
      const next = new Map(list.map(d => [d.deviceId, d.deviceName || 'Bluetooth']));
      if (request.token && JSON.stringify([...next]) === JSON.stringify([...request.items])) return;
      request.items = next;
      update(sender);
    });
    sender.on('destroyed', () => finish(sender));
    sender.on('did-start-navigation', details => {
      if (details.isMainFrame && !details.isSameDocument) finish(sender);
    });
  };
}
module.exports = devices;
