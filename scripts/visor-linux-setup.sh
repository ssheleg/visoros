#!/usr/bin/env bash
set -euo pipefail
umask 077
distro=debian
mode=proot
dry=0
while (($#)); do
    case "$1" in
        --distro) distro=${2:?debian or alpine}; shift 2 ;;
        --mode) mode=${2:?proot or chroot}; shift 2 ;;
        --dry-run) dry=1; shift ;;
        --help|-h) echo "Usage: bash $0 [--distro debian|alpine] [--mode proot|chroot] [--dry-run]"; exit ;;
        *) echo "Unknown option" >&2; exit 2 ;;
    esac
done
case "$mode" in proot|chroot) ;; *) exit 2 ;; esac
case "$distro" in debian|alpine) ;; *) exit 2 ;; esac
src=$(cd "$(dirname "$0")" && pwd)
templates=$src
if [[ -f "$src/../android-configs/agent-runtime.example.yaml" ]]; then
    templates=$src/../android-configs
fi
config=$HOME/.config/visor-android
bin=$HOME/.local/bin
venv=$HOME/.local/share/visor-android/venv

check_stop() {
    local flag
    for flag in "$HOME/.hermes/ESTOP" "$config/ESTOP"; do
        if [[ -e "$flag" || -L "$flag" ]]; then
            echo "ESTOP: read only" >&2
            exit 3
        fi
    done
}
run() {
    check_stop
    if ((dry)); then
        printf 'PLAN'
        printf ' %q' "$@"
        printf '\n'
    else
        "$@"
    fi
}
check_stop
if [[ "${PREFIX:-}" == */com.termux/files/usr ]]; then
    [[ "$mode" == proot ]] || { echo "Enter the chroot first" >&2; exit 2; }
    run pkg install -y proot-distro termux-api
    if [[ ! -d "$PREFIX/var/lib/proot-distro/installed-rootfs/$distro" ]]; then
        run proot-distro install "$distro"
    fi
    # Expand positional parameters in the guest shell.
    # shellcheck disable=SC2016
    run proot-distro login --bind "$src:/mnt" "$distro" -- /bin/sh -ec \
        'command -v bash >/dev/null || apk add bash
         unset PREFIX
         exec bash /mnt/visor-linux-setup.sh --mode proot --distro "$1"' sh "$distro"
    if ((!dry)); then exit 0; fi
fi
if ((!dry)); then
    [[ $(id -u) == 0 ]] || { echo "Run inside the target as guest root" >&2; exit 2; }
    grep -Eq "^ID=\"?$distro\"?$" /etc/os-release || { echo "Wrong distribution" >&2; exit 2; }
    [[ -f "$src/visor-registry.py" && -f "$templates/agent-runtime.example.yaml" ]] ||
        { echo "Missing kit files" >&2; exit 2; }
fi

packages=(python3 git curl jq openssh-client usbutils ca-certificates openssl)
if [[ "$distro" == debian ]]; then
    run apt-get update
    run apt-get install -y "${packages[@]}" python3-venv
else
    run apk add "${packages[@]}" py3-pip py3-virtualenv
fi
run mkdir -p "$config" "$bin" "$HOME/hw-signer/pwa"
run python3 -m venv "$venv"
run "$venv/bin/python" -m pip install esptool pyserial mpremote
if [[ -f "$src/hw-signer.whl" ]]; then
    echo "Keep the original versioned wheel filename" >&2
    exit 2
fi
shopt -s nullglob
wheels=("$src"/hw-signer-*.whl)
if ((${#wheels[@]} > 1)); then echo "Ambiguous wheel" >&2; exit 2; fi
if ((${#wheels[@]} == 1)); then
    run "$venv/bin/python" -m pip install --no-index --find-links "$src" "${wheels[0]}"
    if ((!dry)); then test -x "$venv/bin/hw-signer"; fi
else
    echo "Optional hw-signer CLI: supply a trusted hw-signer-*.whl and dependencies beside setup."
fi
run install -m 700 "$src/visor-registry.py" "$bin/visor-registry.py"
if [[ ! -e "$config/agent-runtime.yaml" ]]; then
    run install -m 600 "$templates/agent-runtime.example.yaml" "$config/agent-runtime.yaml"
fi
if [[ -f "$src/visor-mode.py" && -f "$src/visor-mode.sh" && -f "$templates/connectors.example.yaml" ]]; then
    run install -m 700 "$src/visor-mode.py" "$src/visor-mode.sh" "$bin/"
    if [[ ! -e "$config/connectors.yaml" ]]; then
        run install -m 600 "$templates/connectors.example.yaml" "$config/connectors.yaml"
    fi
fi
if [[ -f "$src/registry.json" ]]; then
    if [[ ! -e "$config/registry.json" ]]; then
        run python3 "$src/visor-registry.py" --index "$src/registry.json" export-sanitized "$config/registry.json"
    else
        echo "Existing registry preserved."
    fi
fi
if [[ ! -e "$config/localhost.pem" && ! -e "$config/localhost.key" ]]; then
    run openssl req -x509 -newkey rsa:3072 -nodes -days 90 -subj /CN=localhost \
        -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
        -keyout "$config/localhost.key" -out "$config/localhost.pem"
fi
if ((dry)); then
    echo "PLAN visor-pwa on https://localhost:8443"
    exit
fi
check_stop
test -s "$config/localhost.pem" && test -s "$config/localhost.key" || exit 1
cat > "$bin/visor-pwa" <<'PY'
#!/usr/bin/env python3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import ssl

home = Path.home()
root = (home / 'hw-signer/pwa').resolve()
cfg = home / '.config/visor-android'
if root != home.resolve() / 'hw-signer/pwa' or not (root / 'index.html').is_file():
    raise SystemExit('Install trusted static PWA files in ~/hw-signer/pwa first')


class Static(SimpleHTTPRequestHandler):
    def send_head(self):
        if any(os.path.lexists(p) for p in (cfg / 'ESTOP', home / '.hermes/ESTOP')):
            self.send_error(503)
            return
        if self.path.split('?', 1)[0] == '/':
            self.path = '/index.html'
        path = Path(self.translate_path(self.path))
        if self.headers.get('Host') not in ('localhost:8443', '127.0.0.1:8443') or (
                path.resolve() != path or root not in path.parents or not path.is_file()):
            self.send_error(403)
            return
        return super().send_head()

    def list_directory(self, path):
        self.send_error(403)

    def log_message(self, *args):
        pass


os.chdir(root)
tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
tls.load_cert_chain(cfg / 'localhost.pem', cfg / 'localhost.key')
with ThreadingHTTPServer(('127.0.0.1', 8443), Static) as server:
    server.socket = tls.wrap_socket(server.socket, server_side=True)
    server.serve_forever()
PY
chmod 700 "$bin/visor-pwa"
# Print a shell command for the next guest session.
# shellcheck disable=SC2016
printf 'Ready. PATH in guest: export PATH="%s:%s/bin:$PATH"\n' "$bin" "$venv"
