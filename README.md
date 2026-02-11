# 📺 krioskium

Kiosk browser manager with auto-restart and health monitoring.

> 🤖 Built with [Claude Code](https://claude.ai/claude-code) + 🧠 human cerebro

## ✨ Features

- 🖥️ Launches Chrome/Chromium in kiosk mode
- 🔄 Auto-restarts browser if it crashes or times out
- 💓 Health monitoring via `<STATUS>{"alive":true}</STATUS>` stderr messages
- 📁 Deterministic profile directory per URL (isolated profiles)
- 📐 Auto-detects display resolution via xrandr
- 🌙 Screen on/off control with programmable schedule
- 🖱️ Optional cursor hiding via CDP CSS injection
- 🔒 **Web admin panel** with:
  - Password-protected access (session tokens with HMAC-SHA256)
  - Real-time status monitoring
  - Restart browser / Reboot system
  - Live screenshot capture via Chrome DevTools Protocol
  - Screen on/off toggle
  - Schedule configuration (auto on/off times)

## 📦 Installation

```bash
bun install
```

## 🚀 Usage

### Development

```bash
bun run dev
```

### Build portable executable

```bash
bun run build
```

This creates `dist/krioskium`, a single-file portable executable (bytecode compiled + minified).

### Run

```bash
./dist/krioskium --help
```

```
krioskium - Kiosk browser manager with auto-restart

Usage: krioskium [options]

Options:
  -u, --url <url>       URL to open (default: https://example.com)
  -w, --width <px>      Window width (default: detected from display)
  -h, --height <px>     Window height (default: detected from display)
  --x <px>              Window X position (default: 0)
  --y <px>              Window Y position (default: 0)
  -b, --browser <path>  Browser path (default: auto-detect chrome/chromium)
  -t, --timeout <ms>    Status timeout before restart (default: 600000)
  -p, --port <port>     Web admin port (default: 7771)
  --no-web              Disable web admin interface
  --trust-origin        Treat URL as secure (allows webcam, mic on HTTP/LAN)
  --title <name>        Kiosk display name (default: unknown kiosk)
  --no-kiosk            Disable kiosk mode (no fullscreen)
  --hide-cursor         Hide mouse cursor on the kiosk page
  --password <pass>     Password for web admin (default: 1234)
  --help                Show this help message
```

### Examples

```bash
# Basic usage - opens URL in fullscreen kiosk
./dist/krioskium -u "https://myapp.com" --password "mysecret"

# Custom window size and position
./dist/krioskium -u "https://myapp.com" -w 1920 -h 1080 --x 0 --y 0

# Specify browser and longer timeout
./dist/krioskium -u "https://myapp.com" -b /usr/bin/chromium -t 10000

# Trust local HTTP origin (for webcam/mic access on LAN)
./dist/krioskium -u "http://192.168.1.50:4000" --trust-origin

# Disable web admin
./dist/krioskium -u "https://myapp.com" --no-web

# No-kiosk mode (windowed) - useful for debugging or granting persistent
# browser permissions (webcam, microphone, notifications, etc.) that get
# saved to the profile directory and persist in future kiosk runs
./dist/krioskium -u "https://myapp.com" --no-kiosk
```

## 💓 Health monitoring

Your web application can emit periodic status messages to stderr:

```
<STATUS>{"alive":true}</STATUS>
```

If no status message is received within the timeout period (default 10 minutes), krioskium will kill and restart the browser.

## 📁 Profile storage

Profiles are stored in `~/.config/krioskium-manager/{hash}/` where `{hash}` is a deterministic hash of the URL. This ensures each URL gets its own isolated browser profile, cache, and schedule configuration.

## 🔒 Web Admin Panel

By default, krioskium starts a web admin panel at `http://localhost:7771`. The panel provides:

- **Status monitoring**: System uptime, kiosk status (alive/error/starting/restarting), last alive timestamp
- **Restart Browser**: Kills and restarts the Chrome/Chromium process
- **Reboot System**: Executes `sudo reboot` (with confirmation dialog)
- **Screenshot**: Captures a real-time screenshot via Chrome DevTools Protocol
- **Screen control**: Turn screen on/off, configure auto on/off schedule

Use `--no-web` to disable the web admin panel, or `-p <port>` to change the port.

## 🧪 Testing

```bash
bun test
```

---

## 🛠️ Kiosk system setup guide

Step-by-step guide for setting up a dedicated kiosk machine on a minimal Linux installation (no desktop environment).

### 1. Install dependencies

**Arch Linux:**

```bash
sudo pacman -S xorg-server xorg-xinit xorg-xrandr xorg-xset xorg-xinput chromium metacity
```

**Debian / Ubuntu:**

```bash
sudo apt install xorg xinit x11-xserver-utils xinput chromium metacity
```

Optional (remote access):

```bash
# Arch
sudo pacman -S x11vnc

# Debian / Ubuntu
sudo apt install x11vnc
```

### 2. Deploy the krioskium binary

Build on your dev machine and copy to the kiosk:

```bash
# On dev machine
bun run build
scp dist/krioskium kiosk-user@kiosk-machine:~/bin/krioskium
```

Or build directly on the kiosk if Bun is installed:

```bash
bun install && bun run build
cp dist/krioskium ~/bin/krioskium
```

### 3. Configure .xinitrc

Create `~/.xinitrc` on the kiosk machine:

```bash
#!/bin/sh

# --- Display configuration ---
# Adjust to your setup: check outputs with `xrandr --query`
# Examples:
#   xrandr --output HDMI-1 --mode 1920x1080
#   xrandr --output DP-4 --rotate left

# --- Touchscreen calibration (if applicable) ---
# Find device IDs with `xinput list`
# Rotation matrix for 90° left: 0 -1 1 1 0 0 0 0 1
# Examples:
#   xinput set-prop <device-id> "Coordinate Transformation Matrix" 0 -1 1 1 0 0 0 0 1

# --- Disable screensaver and power management ---
xset s off
xset -dpms

# --- Window manager (required for Chrome to work properly) ---
metacity &
sleep 1

# --- Optional: VNC server for remote access ---
# x11vnc -forever -usepw -display :0 &

# --- Launch krioskium ---
~/bin/krioskium \
  -u "http://your-app-url:port/" \
  --password "your-admin-password" \
  --title "My Kiosk" \
  --trust-origin \
  -t 600000

# --- Cleanup on exit ---
# killall -9 x11vnc
```

Make it executable:

```bash
chmod +x ~/.xinitrc
```

### 4. Create the systemd service

Create `/etc/systemd/system/kiosk.service`:

```ini
[Unit]
Description=Kiosk X Session
After=systemd-user-sessions.service
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
User=your-kiosk-user
Environment=XDG_VTNR=1
ExecStart=/usr/bin/startx -- vt1
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Replace `your-kiosk-user` with the actual username on the kiosk machine.

### 5. Enable and start

```bash
sudo systemctl daemon-reload
sudo systemctl enable kiosk.service
sudo systemctl start kiosk.service
```

### 6. Optional: allow passwordless reboot

If you want the "Reboot System" button in the web admin to work, add to sudoers:

```bash
sudo visudo
```

Add:

```
your-kiosk-user ALL=(ALL) NOPASSWD: /sbin/reboot
```

### 7. Optional: VNC remote access

Set a VNC password:

```bash
x11vnc -storepasswd
```

Uncomment the `x11vnc` lines in `~/.xinitrc` to enable remote access.

### 📋 Useful commands

```bash
# Check kiosk status
sudo systemctl status kiosk

# View kiosk logs
sudo journalctl -u kiosk -f

# Restart the kiosk
sudo systemctl restart kiosk

# Access web admin (from another machine on the network)
# http://kiosk-ip:7771
```
