import GLib from "gi://GLib"

/** Read and write the small files the app keeps its state in. Failures are logged, never thrown. */

/** The file's text, or null if it's missing or unreadable. `label` starts the log message. */
export function readText(path: string, label: string): string | null {
  try {
    const [ok, bytes] = GLib.file_get_contents(path)
    if (ok) return new TextDecoder().decode(bytes)
  } catch (e) {
    if (!(e instanceof GLib.Error && e.matches(GLib.FileError, GLib.FileError.NOENT))) {
      console.error(`${label}: can't read ${path}: ${e}`)
    }
  }
  return null
}

export function writeText(path: string, label: string, text: string) {
  try {
    GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o755)
    // file_set_contents writes a temp file and renames it into place (atomic).
    GLib.file_set_contents(path, text)
  } catch (e) {
    console.error(`${label}: can't write ${path}: ${e}`)
  }
}
