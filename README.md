# Smart Rosary Desktop

The Smart Rosary Dashboard, Installer and File Manager run in one Electron window.
Choose **Installer** on the welcome screen or the pinned navigation bar.
**← Back** returns to the Dashboard. Use **⌘1 / ⌘2** on macOS and **Ctrl+1 / Ctrl+2**
on Linux and Windows. The footer shows the installed Desktop version.
Smart Rosary, Privacy and About open in the system browser without interrupting the device session.
Both views follow the system appearance until you use
the sun or moon button. The choice is shared and persists across restarts.

## Connecting

- Choose the USB port that appears when you plug in the Rosary, often USB JTAG/Serial or usbmodem. For Bluetooth look for the matching rosary-… name. Confirm access on the device.
- Opening the Installer leaves a connected Dashboard session intact. On an installation action with the same transport, the Dashboard stops polling, revokes its WebMCP session and releases the selected device. The Installer reopens that exact port or GATT device for its own protocol. A device approval may be required again. After transfer, reconnect in the Dashboard. Never interrupt a write.
- If the device is unavailable or you change transports, select the device in the chooser. Check the board and orientation before flashing. ESP32-C3 uses Bluetooth for Dashboard access. USB installation is separate. A full erase deletes user data.
- The build ships the selected firmware, language, intention, wallpaper and audio packages. Optional online audio and wallpaper libraries need Internet access. Help links open in your default browser. Use the [official Dashboard](https://drlechk.github.io/smartrosary-dashboard/) for its origin-restricted WebMCP bridge. The desktop app does not open a local listening port.

## Native USB installation

The desktop host replaces the ESP Web Tools button implementation with a
local [Espressif esptool 5.7.0](https://github.com/espressif/esptool/releases/tag/v5.7.0)
process. The web Installer still builds the model-specific manifest and dynamic
data images. The desktop process checks the selected serial port, chip family,
partition table and file sizes. The USB action reads device metadata and can
reset the board. Only a separate confirmation starts writing. Check the model
and orientation in this dialog. The chip family alone cannot distinguish S3
display variants.

A partial firmware update uses the active OTA slot. An intentions update
without erase merges installed entries. A confirmed full erase includes
the factory preferences. If an unknown partition layout is found, the
operation stops. Inspect the board before explicitly choosing a new-device
installation. Never erase a device to resolve an unexplained read error.
BLE transfers and the running Dashboard keep using the web projects' protocols.

## Build from source

Use Node.js 24, npm, Git, curl, tar, Python 3.12, FFmpeg and ffprobe. On macOS or Linux
clone this repository and run the following in its root.

```sh
npm ci
npm run sources:install
python3.12 -m venv .venv
.venv/bin/python -m pip install -r sources/smartrosary-web-installer/scripts/requirements-build.txt
npm start
```

`npm run sources:install` initializes the Git submodules recursively and installs
their lockfiles. The three top-level dependencies are listed in [.gitmodules](.gitmodules).
Start and build always run each project's own build from the checked-out
sources. The app embeds the resulting pages without modifying their code.
The web projects keep their own release histories. The package keeps the current
OTA ZIP, excludes superseded ZIPs and records the source revisions in
`web/sources.json`. Set PYTHON to override the local interpreter.

Use `npm run sources:update` to fetch the latest main commits of the three
projects. This respects the Installer's nested pins. Review the Git differences,
rebuild, test and commit the gitlink changes together. Dependabot also proposes
weekly submodule updates. A release always uses the tagged revisions.

```sh
npm run stage
npm test
npm run test:electron
```

`npm run tools` verifies the host esptool archive against its pinned SHA-256.
`npm run tools -- all` prepares all four targets. The installed app needs
neither Python nor a system copy of esptool. To update esptool, review
the release, replace the version and hashes in `scripts/esptool.cjs` and
verify the native command tests before rebuilding.

The Electron smoke test uses a temporary profile, simulated device events and
offline assets. No hardware is needed. The Desktop check in Rosary Lab also
runs the SD browser fixtures against these packaged pages.

## Packages and releases

Use `npm run mac` on macOS for Apple Silicon and Intel DMGs, `npm run linux`
for the x86-64 AppImage or `npm run win` for the x64 NSIS setup. Local output
goes to `release/`. Run `npm run verify:windows` after packaging Windows to verify
the icon resources in both executables. On Linux, grant execute permission
to the downloaded AppImage. The macOS application has a local ad hoc signature
and no notarization. Windows builds lack a publisher certificate.

[GitHub Actions](.github/workflows/desktop.yml) tests branches and pull requests.
Only a pushed tag in the exact format `vMAJOR.MINOR.PATCH` (for example
`v0.1.0`) enables packaging and release publication. The version comes from
the tag. Linux builds the shared web files once. macOS runs Electron tests.
Each platform packages those same files on its own runner. A separate job
publishes the four packages and SHA256SUMS.txt after all checks succeed.

## Credits

Credit **SmartRosary and its contributors**. See [LICENSE](LICENSE).
The icon comes from Smart Rosary Companion. Espressif esptool is a separate
executable distributed under its own GPL license. The native directory
contains the license and the [corresponding source](https://github.com/espressif/esptool/tree/v5.7.0)
reference. The bundled projects include
their third-party notices. Electron and Chromium include their own licenses.
