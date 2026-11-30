# BetterBoard
a 4chan board viewer. yes that it

## So why you should download this?
idk man, u can if you want to. i just have it so that i dont blind myself with lightmode

## Feature
essentially 100% of what 4chan do... if you never reply
if u want to reply, still have to do it on 4chan itself (bc captcha and stuff)

## Download
Grab the latest Linux release (`.AppImage`, `.deb`, or `.rpm`) from the [Releases](https://github.com/bwnz1x/BetterBoard/releases) page.

For the AppImage:
```bash
chmod +x BetterBoard_*.AppImage
./BetterBoard_*.AppImage
```

## Build from source
Requires Rust (`cargo`), [Bun](https://bun.sh), and `webkit2gtk-4.1`.

- **Arch Linux**
  ```bash
  sudo pacman -S webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module libappindicator-gtk3 librsvg
  ```
- **Ubuntu / Debian**
  ```bash
  sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
  ```

Then clone and build:
```bash
git clone https://github.com/bwnz1x/BetterBoard.git
cd BetterBoard
bun install
bun run tauri build
```



