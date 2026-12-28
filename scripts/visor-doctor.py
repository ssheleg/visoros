#!/usr/bin/env python3
"""Read-only local diagnostics. No network probes, daemon startup or package installs."""
import argparse
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import sys

BIN = Path(__file__).resolve().parent
ROOT = BIN.parent
CONFIG = ROOT / 'android-configs'
SHELL = {'detect-device', 'provision-visor-android', 'visor-linux-setup',
         'visor-mode', 'visor-doctor', 'wipe-and-flash'}
PYTHON = {'android_host', 'visor-mode', 'visor-doctor', 'visor-registry', 'build-bootanimation'}
FILES = {'agent-runtime.example.yaml', 'connectors.example.yaml', 'fdroid-apps.txt',
         'sample-registry.json', 'udev-visor-devices.rules'}


def output(*args):
    return subprocess.run(args, text=True, capture_output=True, timeout=30, check=True).stdout


def config_ok(path):
    text = path.read_text(encoding='utf-8')
    if not text.strip():
        return False
    if path.suffix in ('.json', '.yaml'):
        data = json.loads(text)
        if path.name.startswith('agent-runtime.'):
            output(sys.executable, '-I', '-B', BIN/'visor-mode.py', '--config', path, 'models', '--json')
            return (data['daemon']['default_action'] == 'deny' and data['mcp']['read_only'] is True
                    and data['estop']['on_error'] == 'stop' and data['os_access']['default_tier'] == 0
                    and data['voice']['enabled'] is False and data['orchestrator']['default'] == 'minimal_local')
        if path.name.startswith('connectors.'):
            return (data['mesh']['public_ports'] == [] and data['inbound']['shell'] is False
                    and all(data[k]['enabled'] is False and data[k]['require_estop_clear'] is True
                            for k in ('inbound', 'mac_host'))
                    and data['accounts']['forward_sessions'] is False
                    and data['hardware_bus']['default'] == 'read_only')
        if path.name == 'sample-registry.json':
            return bool(data['devices']) and all(d['id'] and d['name'] for d in data['devices'])
        return isinstance(data, dict)
    rows = [line for line in text.splitlines() if line and not line.startswith('#')]
    if path.suffix == '.rules':
        return bool(rows) and all(re.fullmatch(
            r'SUBSYSTEM=="(usb|tty)", (ENV\{DEVTYPE\}=="usb_device", )?'
            r'ATTRS?\{idVendor\}=="[0-9a-f]{4}", ATTRS?\{idProduct\}=="[0-9a-f]{4}", '
            r'MODE="0660", GROUP="plugdev", TAG\+="uaccess"(, SYMLINK\+="visor-\w+")?', r) for r in rows)
    return bool(rows) and all(re.fullmatch(r'\w+(?:\.\w+)+(?:\|[^|]+){3}', r) for r in rows)


def integrity():
    results = {}
    paths = ({BIN/(name+'.sh') for name in SHELL} | set(BIN.glob('*.sh'))
             | {BIN/(name+'.py') for name in PYTHON} | {CONFIG/name for name in FILES}
             | set(CONFIG.glob('*')))
    for path in sorted(paths):
        try:
            valid = path.is_file() and not path.is_symlink()
            if valid and path.parent == CONFIG:
                valid = path.name in FILES and config_ok(path)
            elif valid:
                valid = path.name == 'android_host.py' or os.access(path, os.X_OK)
                source = path.read_text()
                if path.suffix == '.sh':
                    output('bash', '-n', path)
                    valid = valid and 'set -euo pipefail' in source
                else:
                    compile(source, path.name, 'exec')
                    valid = valid and bool(source.strip())
        except (OSError, ValueError, KeyError, TypeError, SyntaxError, subprocess.SubprocessError):
            valid = False
        results[path.name if path.name in FILES or path.parent == BIN else 'unknown'] = bool(valid)
    return results


def hygiene():
    # Report counts only. Reject private file types and links without opening them.
    forbidden = [b'Fab'+b'ric', b'/Use'+b'rs/', b'agent'+b'.env', chr(8212).encode()]
    pattern = re.compile(b'|'.join(map(re.escape, forbidden)) +
        rb'|BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY|gh[pousr]_|s[k]-|AKIA[A-Z0-9]{16}'
        rb'|(?:password|api[_-]?key|token|secret|ssid)["\x27]?\s*[:=]\s*["\x27]?[a-z0-9_+-]{8,}', re.I)
    count = failures = size = 0

    def inaccessible(_):
        nonlocal failures
        failures += 1

    for folder, dirs, names in os.walk(ROOT, onerror=inaccessible):
        if Path(folder) == ROOT and '.git' in dirs:
            dirs.remove('.git')
        failures += sum((Path(folder)/d).is_symlink() for d in dirs)
        for name in names:
            count += 1
            path = Path(folder)/name
            try:
                if (path.is_symlink() or not path.is_file() or path.suffix in {'.key','.pem','.env'}
                        or name.startswith(('.env', 'id_rsa', 'id_ed25519'))):
                    failures += 1
                    continue
                size += path.stat().st_size
                if size >= 50_000_000:
                    failures += 1
                    continue
                data = path.read_bytes()
                if path.suffix == '.pyc':
                    # Compiled co_filename includes the interpreter's absolute checkout path.
                    data = data.replace(os.fsencode(ROOT), b'')
                failures += bool(pattern.search(data) or pattern.search(os.fsencode(name)))
            except OSError:
                failures += 1
    return dict(ok=not failures, files=count, bytes=size, findings=failures)


def usb_fallback():
    """Corroborate the target model on macOS without guessing ADB authorization."""
    if sys.platform != 'darwin' or 'ADB_BIN' in os.environ:
        return {}
    try:
        tree = output('ioreg','-p','IOUSB','-n','M2006C3MNG','-r','-d','1','-l','-w0')
        ids = re.findall(r'"USB Serial Number" = "([A-Za-z0-9]+)"', tree)
        if len(ids) == 1 and '"idVendor" = 10007' in tree and '"idProduct" = 65288' in tree:
            return dict(model='M2006C3MNG', usb='2717:ff08', serial=ids[0])
    except (OSError, subprocess.SubprocessError):
        pass
    return {}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--json', action='store_true')
    args = parser.parse_args()
    tools = {name: bool(shutil.which(os.getenv(name.upper()+'_BIN',name)
                                    if name in ('adb','fastboot') else name))
             for name in ('adb','fastboot','python3','bash','openssl')}
    checks = integrity()
    scan = hygiene()
    try:
        mode = json.loads(output(sys.executable, '-I', '-B', BIN/'visor-mode.py', 'status', '--json'))
    except (OSError, ValueError, subprocess.SubprocessError):
        mode = {}
    try:
        device = json.loads(output(BIN/'detect-device.sh', '--json', '--passive'))
        if device['state'] == 'device':
            device['state'] = 'online'
        if device['state'] == 'unavailable':
            device.update(usb_fallback())
        device = {k:v for k,v in device.items() if v is not None}
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        device = dict(state='error', recommendation='Check the transport and the number of connected devices.')
    try:
        # Keep the stop indicator available even when a profile is corrupt.
        active = runpy.run_path(str(BIN/'visor-mode.py'))['stopped']()
        estop = 'ACTIVE' if active or mode.get('estop') == 'ACTIVE' else 'CLEAR'
    except (OSError, KeyError, SyntaxError, RuntimeError, ImportError):
        estop = 'UNKNOWN'
    ok = all(tools.values()) and all(checks.values()) and scan['ok'] and bool(mode) and estop != 'UNKNOWN' and device['state'] != 'error'
    report = dict(ok=ok, tools=tools, integrity=checks, hygiene=scan, device=device, mode=mode,
                  estop=estop, read_only=estop!='CLEAR',
                  adb_ready=ok and device['state']=='online' and estop=='CLEAR')
    if args.json:
        print(json.dumps(report, ensure_ascii=False))
    else:
        for title, items in [('Tools', tools), ('Kit', checks)]:
            print(title, ', '.join(k for k,v in items.items() if not v) or 'OK')
        print('Android', device['state'], device.get('model',''), device.get('recommendation',''))
        print('ESTOP', estop, 'read-only' if report['read_only'] else '')
        print('Profile', mode.get('mode','?'), mode.get('model','?'), mode.get('endpoint_env','?'))
        print('Reload required', {True:'yes',False:'no'}.get(mode.get('reload_needed'),'?'))
        print('Files checked', scan['files'], 'findings', scan['findings'])
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
