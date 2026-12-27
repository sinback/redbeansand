# redbeansand

A Hyprland ricing project: a gamified productivity app that lives on sinback's desktop.
Built with [AGS v3](https://aylur.github.io/ags/) (Astal + Gnim, GTK4, TypeScript/JSX).

Right now it's a dedicated `redbeansand` Hyprland workspace showing the plum bean art and a
placeholder calendar card. Click the bean icon at the far left of waybar, or press `` SUPER+` ``,
to open it. The icon is highlighted (matugen active-workspace colors) while you're there.

## Layout

| Path | What |
|------|------|
| `app/` | The AGS project. Entry point `app/app.ts`; widgets in `app/widget/`; styles in `app/style.css`. |
| `assets/` | Art. `wallpaper-plum.png` is the workspace backdrop; `bean-native.png` is the bean cropped at native pixel scale (1/6 of the wallpaper); `waybar-icon-*.png` are the bar icons. |
| `bin/redbeansand` | Launcher: `open` (default), `start`, `restart`, `quit`, `log`. |
| `bin/redbeansand-waybar` | Waybar custom module: watches Hyprland's event socket and marks the icon `active` while the workspace is focused. |
| `hypr/redbeansand.lua` | Hyprland workspace and window rules, plus the `` SUPER+` `` bind. Loaded from `hyprland.lua` in the dotfiles repo. |

## How it fits together

- The app runs as the AGS instance `redbeansand`, so its window class is `io.Astal.redbeansand`.
- Its main window is a regular toplevel window, not a layer-shell surface. A Hyprland window rule
  sends it to `name:redbeansand` silently, and a workspace rule drops gaps, borders and rounding
  there, so the window fills the whole workspace below waybar.
- Closing the window (e.g. `SUPER+C`) only hides it. The app keeps running, and `redbeansand open`
  brings the window back.
- The app is **not** autostarted. The first click on the waybar icon starts it, which takes about a
  second.

### Changes in `~/dotfiles`

- `config/.config/hypr/hyprland.lua` loads `hypr/redbeansand.lua` (inside `pcall`, so a broken
  checkout can't break Hyprland; failures show up as a notification).
- `config/.config/waybar/config.jsonc` adds `custom/redbeansand` at the start of `modules-left` and
  hides the `redbeansand` workspace from `hyprland/workspaces`.
- `config/.config/waybar/style.css` styles `#custom-redbeansand`. The bean is drawn as a CSS
  background image, and `.active` uses the same colors as `#workspaces button.active`.

## Development

```bash
bin/redbeansand restart   # pick up code changes
bin/redbeansand log       # follow stdout/stderr (~/.local/state/redbeansand/ags.log)
ags inspect -i redbeansand  # GTK inspector
```

Editor types are gitignored and machine-local. To regenerate them:

```bash
cd app
ags types -d .
mkdir -p node_modules
ln -sfn /usr/share/ags/js node_modules/ags
ln -sfn /usr/share/ags/js/node_modules/gnim node_modules/gnim
```

Use the AGS **v3** and Gnim docs. Much of the AGS code online is v1/v2 and no longer applies.

## Regenerating the icon

```bash
magick assets/wallpaper-plum.png -crop 648x648+630+231 +repage \
  -fx '(r>0.6 && g>0.35 && b<0.4) ? #2b1630 : u' -sample 108x108 assets/bean-native.png
for s in 22 44; do
  magick assets/bean-native.png -filter Lanczos -resize ${s}x${s} \
    \( -size ${s}x${s} xc:none -fill white -draw "roundrectangle 0,0 $((s-1)),$((s-1)) $((s/4)),$((s/4))" \) \
    -alpha set -compose DstIn -composite assets/waybar-icon-${s}.png
done
```
