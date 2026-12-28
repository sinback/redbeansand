import GLib from "gi://GLib"
import Gio from "gi://Gio"

/**
 * Whether a program can really run: `argv` (e.g. `glances -V`) exits 0. Being
 * on PATH isn't enough, since pyenv's shims are there even when the active
 * Python doesn't have the program. Runs from home, as the launcher does, so
 * pyenv picks the same version.
 */
export function canRun(argv: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const launcher = new Gio.SubprocessLauncher({
        flags: Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE,
      })
      launcher.set_cwd(GLib.get_home_dir())
      // ags preloads gtk4-layer-shell into the app; other programs don't want it.
      launcher.unsetenv("LD_PRELOAD")
      launcher.spawnv(argv).wait_check_async(null, (process, result) => {
        try {
          resolve(process!.wait_check_finish(result))
        } catch {
          resolve(false)
        }
      })
    } catch {
      resolve(false) // not on PATH
    }
  })
}
