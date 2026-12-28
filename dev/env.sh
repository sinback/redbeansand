# Source this to use the tools dev/cloud-setup installed. Does nothing on a
# machine without them (sinback's computer uses its own Arch packages).
# shellcheck shell=bash
if [[ -f /opt/redbeansand/env.sh ]]; then
    # shellcheck source=/dev/null
    . /opt/redbeansand/env.sh
    [[ ! -d /opt/redbeansand/bin ]] || export PATH="/opt/redbeansand/bin:$PATH"
elif ! command -v ags >/dev/null; then
    echo "ags not found. On a cloud machine, run dev/cloud-setup first." >&2
fi
