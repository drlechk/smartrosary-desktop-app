// Retain the Installer's manifest producer and activation control. The desktop
// host alone handles the gesture, so ESP Web Tools never opens a second port.
customElements.define('esp-web-install-button',class extends HTMLElement {
  connectedCallback() {
    this.setAttribute('install-supported','');
    const slot=document.createElement('slot');
    slot.name='activate';
    this.attachShadow({mode:'open'}).append(slot);
  }
});
