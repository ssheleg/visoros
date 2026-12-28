"""Host-only Android transport, preflight and installation routines."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
CONFIG = HERE.parent / 'android-configs'
ADB = os.getenv('ADB_BIN', 'adb')
FASTBOOT = os.getenv('FASTBOOT_BIN', 'fastboot')
PIXEL = set(('tokay caiman komodo comet shiba husky akita panther cheetah lynx '
             'tangorpro felix oriole raven bluejay tegu frankel blazer mustang rango').split())
LINEAGE = set(('guacamole fajita enchilada beryllium alioth dumpling cheeseburger sargo '
               'bonito lavender sweet kebab lemonade lemonadep instantnoodle hotdog '
               'redfin bramble sunfish coral flame crosshatch blueline').split())
CONNECT = 'No Android device available. Connect a USB data cable and authorize USB debugging, or enter fastboot mode.'
UNAUTHORIZED = ('USB debugging is not authorized. Unlock the connected phone, '
                'verify the computer fingerprint and confirm “Allow USB debugging”. '
                'Select “Always allow from this computer” only for a trusted computer.')
XIAOMI = set('angelican angelica cattail dandelion lavender sweet beryllium alioth'.split())
MI_UNLOCK = ('On Xiaomi devices running MIUI, enable OEM unlocking and link your Mi Account over mobile data '
             'in Mi Unlock status. Mi Unlock Tool may require you to wait 72 to 168 hours. Unlocking erases your data.')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(*cmd, optional=False):
    p = subprocess.run(cmd, capture_output=True, text=True, errors='replace', timeout=15)
    if p.returncode:
        require(optional, f'Could not run {cmd[1]}')
        return ''
    # Fastboot reports getvar on stderr, adb may report daemon startup there.
    return (p.stdout + ('\n' + p.stderr if 'getvar' in cmd else '')).strip()


def run(apply, *cmd):
    print('RUN' if apply else 'PLAN', shlex.join(map(str, cmd)), flush=True)
    if apply:
        subprocess.run(cmd, check=True)


def passive_devices():
    """Query an existing local server without starting adb or changing host files."""
    with socket.create_connection(('127.0.0.1', 5037), timeout=2) as sock:
        sock.sendall(b'000chost:devices')
        with sock.makefile('rb') as reply:
            if reply.read(4) != b'OKAY':
                raise OSError
            size = int(reply.read(4), 16)
            data = reply.read(size)
            if len(data) != size:
                raise OSError
            return data.decode()


def discover(adb_only=False, passive=False):
    devices = []
    unavailable = False
    for mode, binary in [('adb', ADB), ('fastboot', FASTBOOT)]:
        if adb_only and mode != 'adb':
            continue
        if passive and mode == 'adb' and 'ADB_BIN' not in os.environ:
            try:
                listing = passive_devices()
            except (OSError, ValueError):
                unavailable = True
                continue
        elif shutil.which(binary):
            listing = read(binary, 'devices')
        else:
            require(mode.upper() + '_BIN' not in os.environ, f'Could not find {mode}')
            continue
        for line in listing.splitlines():
            if not line.strip() or line.startswith(('List of devices attached', '* daemon')):
                continue
            fields = line.split()
            require(len(fields) >= 2, 'Unexpected transport response')
            devices.append((mode, fields[0], fields[1]))
    require(len(devices) <= 1, 'Connect exactly one device')
    return devices[0] if devices else ('none', '', 'unavailable' if unavailable else '')


def prop(serial, name):
    return read(ADB, '-s', serial, 'shell', 'getprop', name, optional=True)


def var(serial, name):
    reply = read(FASTBOOT, '-s', serial, 'getvar', name, optional=True)
    pattern = r'(?im)^\s*(?:\(bootloader\)\s*)?' + re.escape(name) + r':\s*([^\s]+)\s*$'
    values = re.findall(pattern, reply)
    return values[0] if len(values) == 1 else ''


def boolean(value):
    return {'true': True, 'yes': True, '1': True, 'false': False,
            'no': False, '0': False}.get(value.lower())


def identity(mode, serial):
    if mode == 'adb':
        code = prop(serial, 'ro.product.device')
        locked = boolean(prop(serial, 'ro.boot.flash.locked'))
    else:
        code = var(serial, 'product')
        unlocked = boolean(var(serial, 'unlocked'))
        locked = None if unlocked is None else not unlocked
    return code, {None: 'unknown', True: 'locked', False: 'unlocked'}[locked]


def recommendation(d):
    code = d['codename']
    note = ''
    if (code in XIAOMI or d.get('miui_version') or
            (d.get('manufacturer') or '').lower() in ('xiaomi', 'redmi', 'poco')):
        note = (' ' + MI_UNLOCK + ' For a GSI, verify vbmeta compatibility and the AVB/dm-verity requirements. '
                'If is-logical:system=yes, the device requires fastbootd.')
    if code in PIXEL:
        return ('GrapheneOS. Check device support and OEM unlocking. '
                'Web https://grapheneos.org/install/web or CLI https://grapheneos.org/install/cli')
    if code in LINEAGE:
        return (f'LineageOS. Check the device variant and current builds at https://wiki.lineageos.org/devices/{code}/ '
                'Consider postmarketOS if the mainline kernel supports this device.' + note)
    if d['treble']:
        layout = {True: 'A/B', False: 'A-only', None: 'unknown slot layout'}[d['ab']]
        image = 'check the ABI and partition layout'
        if d['abi'] == 'arm64-v8a' and d['ab'] is not None:
            image = 'arm64_bvN' if d['ab'] else 'arm64_avN or arm64_bvN for system-as-root'
        elif (d['abi'] == 'armeabi-v7a' and not d.get('abi_list64')
              and 'arm64' not in (d.get('abi_list') or '')):
            image = 'a64_bvN (32-bit userspace, A/B format) only after confirming binder64 and system-as-root'
        return (f'Project Treble AOSP GSI, {layout}, {image}, vanilla without GApps. '
                'Verify system-as-root and vendor compatibility. Use VNDKLite only if the port requires it.' + note)
    return 'Insufficient information. Check device support and use adb to verify Treble support in Android.' + note


def detect(args):
    mode, serial, state = discover(passive=args.passive)
    d = dict.fromkeys(('manufacturer model codename android_version sdk abi treble vndk '
                       'miui_version platform abi_list abi_list64 '
                       'ab slot_count bootloader dynamic_partitions').split())
    if (mode, state) not in (('adb', 'device'), ('fastboot', 'fastboot')):
        mode = 'none'
    d.update(mode=mode, serial=serial or None, state=state or 'none')
    # Doctor only needs the transport state. Never start a client in passive mode.
    if mode == 'adb' and args.passive and 'ADB_BIN' not in os.environ:
        d['recommendation'] = 'Run detect-device.sh without --passive to inspect device properties.'
        print(json.dumps(d, ensure_ascii=False) if args.json else f'{mode} {serial} {state}')
        return
    if mode != 'none':
        d['codename'], d['bootloader'] = identity(mode, serial)
    if mode == 'adb':
        for key, name in dict(manufacturer='product.manufacturer', model='product.model',
                              android_version='build.version.release', sdk='build.version.sdk',
                              miui_version='miui.ui.version.name', platform='board.platform',
                              abi_list='product.cpu.abilist', abi_list64='product.cpu.abilist64',
                              abi='product.cpu.abi', vndk='vndk.version').items():
            d[key] = prop(serial, 'ro.' + name) or None
        d['treble'] = boolean(prop(serial, 'ro.treble.enabled'))
        d['ab'] = boolean(prop(serial, 'ro.build.ab_update'))
        d['dynamic_partitions'] = boolean(prop(serial, 'ro.boot.dynamic_partitions')
                                          or prop(serial, 'ro.boot.dynamic_partitions_retrofit'))
    elif mode == 'fastboot':
        slots = var(serial, 'slot-count')
        if slots in ('1', '2'):
            d.update(slot_count=int(slots), ab=slots == '2')
        d['dynamic_partitions'] = boolean(var(serial, 'is-logical:system'))
    d['recommendation'] = recommendation(d) if mode != 'none' else (state + ' ' + CONNECT).strip()
    if state == 'unavailable':
        d['recommendation'] = 'The adb server is unavailable. Authorization status is unknown. Check the connection in a local terminal.'
    if state == 'unauthorized':
        d['recommendation'] = 'unauthorized: ' + UNAUTHORIZED
    if args.json:
        print(json.dumps(d, ensure_ascii=False))
    else:
        for key, value in d.items():
            print(f"{key}: {value if value is not None else '?'}")
        if mode == 'none':
            sys.exit(2)


def checksum(image):
    digest = hashlib.sha256()
    with image.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def expected_hash(args, image):
    if args.sha256_file:
        lines = Path(args.sha256_file).read_text().strip().splitlines()
        matches = []
        for line in lines:
            m = re.fullmatch(r'([A-Fa-f0-9]{64})(?:[ \t]+\*?(.+))?', line)
            if m and (m[2] == image.name or (not m[2] and len(lines) == 1)):
                matches.append(m[1])
        require(len(matches) == 1, 'Provide exactly one SHA-256 checksum for this file')
        return matches[0].lower()
    require(re.fullmatch('[a-fA-F0-9]{64}', args.sha256), 'Invalid SHA-256 digest')
    return args.sha256.lower()


def flash(args):
    require(not args.force_generic_unlock or args.unlock_bootloader,
            '--force-generic-unlock requires --unlock-bootloader')
    require((args.vbmeta is None) == (args.vbmeta_sha256 is None),
            'Specify --vbmeta and --vbmeta-sha256 together')
    image = Path(args.image).absolute()
    require(image.is_file() and image.stat().st_size and not image.is_symlink(),
            'The image must be a nonempty regular file')
    expected = expected_hash(args, image)
    originals = {image: image.stat()}
    if args.vbmeta is not None:
        require(args.mode == 'gsi', 'vbmeta is only supported in gsi mode')
        vbmeta = Path(args.vbmeta).absolute()
        require(vbmeta.suffix.lower() == '.img' and not vbmeta.is_symlink()
                and vbmeta.is_file() and vbmeta.stat().st_size and not vbmeta.samefile(image),
                'Use a separate nonempty regular .img file for vbmeta')
        originals[vbmeta] = vbmeta.stat()
        require(re.fullmatch('[a-fA-F0-9]{64}', args.vbmeta_sha256)
                and checksum(vbmeta) == args.vbmeta_sha256.lower(), 'The vbmeta SHA-256 digest does not match')
    require(checksum(image) == expected, 'The image SHA-256 digest does not match')
    require(re.fullmatch('[A-Za-z0-9_.-]+', args.expected_codename), 'Invalid device codename')
    if args.mode == 'factory':
        require(image.suffix.lower() == '.zip' and zipfile.is_zipfile(image),
                'A compatible fastboot update ZIP is required')
        with zipfile.ZipFile(image) as archive:
            require('android-info.txt' in archive.namelist() and 'boot.img' in archive.namelist(),
                    'Could not find the inner fastboot update ZIP')
    else:
        require(image.suffix.lower() == '.img', 'Use an extracted .img file')
    mode, serial, state = discover()
    require((mode, state) in [('adb','device'), ('fastboot','fastboot')], CONNECT)
    code, lock = identity(mode, serial)
    require(code == args.expected_codename, 'The codename does not match the device')
    print(f'{mode} {serial} {code} {lock} SHA-256 OK')
    require(lock != 'unknown', 'Could not verify the bootloader state')
    if lock == 'locked' and args.unlock_bootloader and not args.force_generic_unlock:
        require(code.lower() not in XIAOMI and not (
            mode == 'adb' and prop(serial, 'ro.miui.ui.version.name')), MI_UNLOCK)
    if mode == 'adb':
        require(not args.apply, 'Enter fastboot mode and repeat the check')
        print('PLAN adb -s', serial, 'reboot bootloader')
        print('Repeat the check in fastboot mode before writing. Selected mode', args.mode)
        return

    def execute(*action):
        if args.apply:
            require(discover() == (mode, serial, state) and identity(mode, serial) == (code, lock),
                    'The device or bootloader state changed')
            for path, original in originals.items():
                current = path.stat()
                require(not path.is_symlink() and os.path.samestat(original, current)
                        and original.st_ctime_ns == current.st_ctime_ns
                        and original.st_size == current.st_size, 'The image file changed')
        run(args.apply, FASTBOOT, '-s', serial, *action)

    if lock == 'locked':
        require(args.unlock_bootloader, 'The bootloader is locked. Unlocking erases your data.')
        require(boolean(var(serial, 'is-userspace')) is not True, 'Enter bootloader mode')
        execute('flashing', 'unlock')
        print('Confirm on the phone. Flashing has not started. Repeat the check after unlocking.')
        return
    require(not args.unlock_bootloader, 'The bootloader is already unlocked. Retry without the unlock flag.')
    if args.mode == 'factory':
        execute('-w', 'update', image)
    else:
        if args.mode == 'gsi':
            if boolean(var(serial, 'is-logical:system')):
                require(boolean(var(serial, 'is-userspace')), 'A logical system partition requires fastbootd')
            if args.vbmeta is not None:
                print('Warning! Flashing vbmeta disables AVB/dm-verity. Flashing the system image is followed by a data wipe.')
                execute('--disable-verity', '--disable-verification', 'flash', 'vbmeta', vbmeta)
            execute('flash', 'system', image)
            execute('-w')
        else:
            size = var(serial, 'partition-size:recovery')
            require(size and int(size, 16) >= image.stat().st_size, 'Could not verify that the recovery partition is large enough')
            execute('flash', 'recovery', image)
            print('Follow the recovery guide for your device to wipe data and install the OS separately.')


def provision(args):
    require(not args.push_runtime or args.push_linux_setup, "--push-runtime requires --push-linux-setup")
    apply = not args.dry_run
    if args.dns_host:
        require(not args.skip_hardening and len(args.dns_host) <= 253 and
                re.fullmatch(r'(?:[a-zA-Z0-9][a-zA-Z0-9-]{0,62}\.)+[a-zA-Z]{2,63}', args.dns_host),
                'Specify the DNS hostname of the DoT provider')
    serial = 'SERIAL'
    if apply:
        mode, serial, state = discover(adb_only=True)
        require((mode, state) == ('adb', 'device'), CONNECT)
    adb = [ADB, '-s', serial]
    if args.apk_dir:
        require(args.apk_dir.is_dir(), 'APK directory not found')
    if not args.skip_apk:
        installed = set()
        if apply:
            installed = set(read(*adb, 'shell', 'pm', 'list', 'packages').splitlines())
        for line in (CONFIG / 'fdroid-apps.txt').read_text().splitlines():
            if not line or line.startswith('#'):
                continue
            package, category, role, source = line.split('|')
            apk = args.apk_dir / (package + '.apk') if args.apk_dir else None
            if 'package:' + package in installed:
                print('OK', package)
            elif apk and apk.is_file():
                require(not apk.is_symlink() and apk.stat().st_size, 'Invalid APK')
                if apply:
                    require(shutil.which('aapt'), 'Android SDK Build Tools (aapt) are required to verify the APK')
                    manifest = read('aapt', 'dump', 'badging', str(apk.absolute()))
                    require(manifest.startswith(f"package: name='{package}'"), 'Package ID mismatch')
                run(apply, *adb, 'install', '-r', apk.absolute())
            else:
                print('MANUAL', package, category, role, source, sep=' | ')

    if not args.skip_hardening:
        # Keep USB authorization, developer controls, network validation and updates intact.
        if args.dns_host:
            run(apply, *adb, 'shell', 'settings', 'put', 'global', 'private_dns_specifier', args.dns_host)
            run(apply, *adb, 'shell', 'settings', 'put', 'global', 'private_dns_mode', 'hostname')
        elif not apply or read(*adb, 'shell', 'settings', 'get', 'global', 'private_dns_mode') in ('off','null',''):
            run(apply, *adb, 'shell', 'settings', 'put', 'global', 'private_dns_mode', 'opportunistic')
        for namespace, key, value in [
            ('secure', 'send_action_app_error', '0'),
            ('secure', 'usb_audio_automatic_routing_disabled', '1'),
            ('global', 'stay_on_while_plugged_in', '0'),
            ('global', 'window_animation_scale', '0.5'),
            ('global', 'transition_animation_scale', '0.5'),
            ('global', 'animator_duration_scale', '0.5'),
        ]:
            run(apply, *adb, 'shell', 'settings', 'put', namespace, key, value)
        if args.disable_feedback:
            run(apply, *adb, 'shell', 'pm', 'disable-user', '--user', '0', 'com.google.android.feedback')

    dest = '/sdcard/Download/visor-android/'
    if args.push_linux_setup or args.registry_export:
        run(apply, *adb, 'shell', 'mkdir', '-p', dest)
    if args.push_linux_setup:
        for path in (HERE / 'visor-linux-setup.sh', HERE / 'visor-registry.py',
                     CONFIG / 'agent-runtime.example.yaml', CONFIG / 'udev-visor-devices.rules'):
            run(apply, *adb, 'push', path, dest + path.name)
    if args.push_runtime:
        for path in (HERE / 'visor-mode.py', HERE / 'visor-mode.sh', CONFIG / 'connectors.example.yaml'):
            run(apply, *adb, 'push', path, dest + path.name)
    if args.registry_export:
        require(args.registry_export.is_file(), 'Public index not found')
        if apply:
            with tempfile.TemporaryDirectory() as work:
                export = Path(work) / 'registry.json'
                subprocess.run([sys.executable, '-I', '-B', HERE / 'visor-registry.py',
                                '--index', args.registry_export, 'export-sanitized', export], check=True)
                run(True, *adb, 'push', export, dest + export.name)
        else:
            print('PLAN export-sanitized + adb push', dest + 'registry.json')


def main():
    parser = argparse.ArgumentParser(allow_abbrev=False)
    sub = parser.add_subparsers(required=True)
    detection = sub.add_parser('detect', allow_abbrev=False)
    detection.add_argument('--json', action='store_true')
    detection.add_argument('--passive', action='store_true', help='Read adb status without starting the server')
    detection.set_defaults(func=detect)
    flashing = sub.add_parser('flash', allow_abbrev=False)
    flashing.set_defaults(func=flash)
    flashing.add_argument('--mode', choices=['gsi', 'factory', 'recovery'], required=True)
    flashing.add_argument('--expected-codename', required=True)
    flashing.add_argument('--image', required=True)
    hashes = flashing.add_mutually_exclusive_group(required=True)
    hashes.add_argument('--sha256')
    hashes.add_argument('--sha256-file')
    action = flashing.add_mutually_exclusive_group()
    action.add_argument('--apply', action='store_true')
    action.add_argument('--dry-run', action='store_true')
    flashing.add_argument('--unlock-bootloader', action='store_true')
    flashing.add_argument('--force-generic-unlock', action='store_true', help='Allow the standard bootloader unlock operation on Xiaomi devices')
    flashing.add_argument('--vbmeta', help='Separate vbmeta.img file for a GSI')
    flashing.add_argument('--vbmeta-sha256')
    setup = sub.add_parser('provision', allow_abbrev=False)
    setup.set_defaults(func=provision)
    for flag in ['dry-run','skip-apk','skip-hardening','push-linux-setup','push-runtime','disable-feedback']:
        setup.add_argument('--' + flag, action='store_true')
    setup.add_argument('--registry-export', type=Path)
    setup.add_argument('--apk-dir', type=Path)
    setup.add_argument('--dns-host')
    args = parser.parse_args()
    args.func(args)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, subprocess.SubprocessError, zipfile.BadZipFile) as error:
        sys.exit(f'Error: {error}')
