import hashlib
import ast
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import zlib
import tempfile
import unittest
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'android-configs'
SCRIPTS = ROOT / 'scripts'
SAMPLE = CONFIG / 'sample-registry.json'
MODELS = ['deepseek/deepseek-v4-pro-0813', 'deepseek/deepseek-v4.1-flash-1214']
NOTICE = ('Verified with tests and mocks. Downloading and flashing the base image requires '
          'a connected Android device or its exact model.')
CYRILLIC = re.compile(r'[\u0400-\u052f]')

# Every invocation is recorded before dispatch, including rejected commands.
MOCK = r"""#!/usr/bin/env python3
import json, os, sys
from pathlib import Path

opt = json.loads(Path('device.json').read_text())
tool = Path(sys.argv[0]).name
args = sys.argv[1:]
with open('calls', 'a') as log:
    print(json.dumps([tool] + args), file=log)
if args == ['devices']:
    if tool == 'fastboot' and opt.get('swap') and Path('seen').exists():
        print('OTHER fastboot')
        sys.exit()
    print(opt.get(tool, ''))
    sys.exit()
if args[:2] != ['-s', 'ABC']:
    sys.exit(41)
args = args[2:]
if args == opt.get('fail'):
    sys.exit(42)
if args[:2] == ['shell','getprop']:
    print(opt.get(args[2], ''))
elif args[0] == 'getvar':
    key = args[1]
    if key == 'unlocked' and opt.get('swap'):
        Path('seen').touch()
    if key not in opt:
        sys.exit(43)
    print('(bootloader) ' + key + ': ' + str(opt[key]), file=sys.stderr)
    print('Finished. Total time: 0.001s', file=sys.stderr)
elif args[:4] == ['shell', 'pm', 'list', 'packages']:
    print('package:com.termux')
elif args[:3] == ['shell','settings','get']:
    print(opt.get('dns', 'off'))
elif args[:4] == ['--disable-verity', '--disable-verification', 'flash', 'vbmeta']:
    if opt.get('change_system'):
        Path('system test.img').write_bytes(b'changed')
elif args[0] not in ('flash','flashing','-w','shell','push','install','reboot'):
    sys.exit(44)
"""


class Kit(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory(dir=ROOT)
        self.addCleanup(work.cleanup)
        self.tmp = Path(work.name)
        self.env = dict(PATH=str(self.tmp) + os.pathsep + os.environ['PATH'], HOME=str(self.tmp),
                        TMPDIR=str(self.tmp), PYTHONDONTWRITEBYTECODE='1')
        for tool in ('adb', 'fastboot'):
            path = self.tmp / tool
            path.write_text(MOCK)
            path.chmod(0o755)
            self.env[tool.upper() + '_BIN'] = str(path)
        self.device = {}
        self.log = self.tmp / 'calls'
        self.image = self.tmp / 'system test.img'
        self.image.write_bytes(b'fixture')
        self.digest = hashlib.sha256(self.image.read_bytes()).hexdigest()

    def invoke(self, name, *args, ok=True, **extra):
        (self.tmp / 'device.json').write_text(json.dumps(self.device))
        self.log.write_text('')
        p = subprocess.run([SCRIPTS / name, *args], cwd=self.tmp, text=True,
                           capture_output=True, env={**self.env, **extra}, timeout=15)
        self.calls = [json.loads(line) for line in self.log.read_text().splitlines()]
        self.writes = [c[3:] for c in self.calls if c[1:] != ['devices']
                       and c[3:4] != ['getvar'] and c[3:5] != ['shell', 'getprop']]
        self.assertEqual(p.returncode == 0, ok, (p.returncode, p.stdout, p.stderr))
        if ok:
            self.assertFalse(p.stderr, p.stderr)
        return p

    def detect(self, **kw):
        return json.loads(self.invoke('detect-device.sh', '--json', **kw).stdout)

    def test_unauthorized(self):
        self.device = {'adb': 'ABC unauthorized'}
        d = self.detect()
        self.assertEqual((d['serial'], d['state']), ('ABC', 'unauthorized'))
        self.assertIsNone(d['codename'])
        self.assertIn('Always allow from this computer', d['recommendation'])
        p = self.invoke('detect-device.sh', ok=False)
        self.assertIn('Allow USB debugging', p.stdout)
        self.assertTrue(all(c[1:] == ['devices'] for c in self.calls))

    def test_angelican(self):
        self.device = {'adb': 'ABC device', 'ro.product.device': 'angelican',
                       'ro.miui.ui.version.name': 'V12', 'ro.board.platform': 'mt6765',
                       'ro.treble.enabled': 'true', 'ro.product.cpu.abi': 'armeabi-v7a',
                       'ro.product.cpu.abilist': 'armeabi-v7a,armeabi',
                       'ro.product.cpu.abilist64': '', 'ro.build.ab_update': 'false'}
        d = self.detect()
        self.assertEqual((d['miui_version'], d['platform'], d['abi_list'], d['abi_list64']),
                         ('V12', 'mt6765', 'armeabi-v7a,armeabi', None))
        for word in ('a64_bvN', 'vanilla', 'Xiaomi', 'Mi Unlock', 'vbmeta', 'fastbootd'):
            self.assertIn(word, d['recommendation'])
        self.assertNotIn('arm64_bvN', d['recommendation'])
        self.device['ro.product.cpu.abilist64'] = 'arm64-v8a'
        self.assertNotIn('a64_bvN', self.detect()['recommendation'])

    def test_pixel(self):
        self.device = {'adb': 'List of devices attached\nABC\tdevice',
                       'ro.product.device': 'shiba', 'ro.product.model': 'Pixel 8',
                       'ro.product.manufacturer': 'Google', 'ro.boot.flash.locked': '1',
                       'ro.build.version.release': '14', 'ro.build.version.sdk': '34'}
        d = self.detect()
        self.assertEqual((d['mode'], d['model'], d['sdk'], d['bootloader']),
                         ('adb', 'Pixel 8', '34', 'locked'))
        self.assertIn('GrapheneOS', d['recommendation'])
        self.assertIn('grapheneos.org/install', d['recommendation'])

    def test_lineage(self):
        self.device = {'adb': 'ABC device', 'ro.product.device': 'beryllium'}
        self.assertIn('LineageOS', self.detect()['recommendation'])

    def test_treble(self):
        self.device = {'adb': 'ABC device', 'ro.product.device': 'generic',
                       'ro.treble.enabled': 'true', 'ro.vndk.version': '31',
                       'ro.product.cpu.abi': 'arm64-v8a', 'ro.build.ab_update': 'true',
                       'ro.boot.dynamic_partitions': 'true'}
        d = self.detect()
        for word in ('Project Treble AOSP GSI', 'arm64_bvN', 'A/B', 'vanilla'):
            self.assertIn(word, d['recommendation'])
        self.assertTrue(d['dynamic_partitions'])
        self.device['ro.build.ab_update'] = 'false'
        self.assertIn('A-only', self.detect()['recommendation'])
        self.device.pop('ro.product.cpu.abi')
        self.assertNotIn('arm64_bvN', self.detect()['recommendation'])

    def test_fastboot(self):
        for state, expected in [('yes','unlocked'), ('no','locked'), ('?', 'unknown')]:
            self.device = {'fastboot': 'ABC fastboot', 'product': 'tokay',
                           'unlocked': state, 'slot-count': '2'}
            d = self.detect()
            self.assertEqual((d['mode'], d['bootloader'], d['ab']),
                             ('fastboot', expected, True))
            self.assertEqual(d['codename'], 'tokay')
            self.assertIsNone(d['treble'])

    def test_no_device(self):
        p = self.invoke('detect-device.sh', ok=False)
        self.assertEqual(p.returncode, 2)
        self.assertIn('USB', p.stdout)
        self.assertEqual(self.detect()['mode'], 'none')
        self.device['adb'] = 'ABC unauthorized'
        self.assertIn('unauthorized', self.detect()['recommendation'])

    def flash(self, *args, digest=None, mode='gsi', ok=False):
        opts = ['--expected-codename', 'generic', '--image', str(self.image), '--mode', mode]
        if '--sha256-file' not in args:
            opts += ['--sha256', digest or self.digest]
        return self.invoke('wipe-and-flash.sh', *opts, *args, ok=ok)

    def fastboot(self, **kw):
        self.device = dict(fastboot='ABC fastboot', product='generic', unlocked='yes', **kw)

    def vbmeta(self):
        self.fastboot(**{'is-logical:system': 'yes', 'is-userspace': 'yes'})
        path = self.tmp / 'vbmeta test.img'
        path.write_bytes(b'metadata')
        return ['--vbmeta', str(path), '--vbmeta-sha256', hashlib.sha256(b'metadata').hexdigest()]

    def test_vbmeta_preflight(self):
        args = self.vbmeta()
        for bad in [args[:2], args[2:], args[:-1]+['f'*64], args[:-1]+['no'],
                    ['--vbmeta', str(self.image), '--vbmeta-sha256', self.digest]]:
            self.flash('--apply', *bad)
            self.assertFalse(self.calls)
        self.flash('--apply', *args, mode='recovery')
        self.assertFalse(self.calls)
        path = Path(args[1])
        for alt in (self.tmp / 'bad.zip', self.tmp / 'link.img', self.tmp / 'empty.img'):
            if alt.name == 'link.img':
                alt.symlink_to(path)
            else:
                alt.write_bytes(b'' if alt.name == 'empty.img' else path.read_bytes())
            self.flash('--apply', '--vbmeta', str(alt), *args[2:])
            self.assertFalse(self.calls)
        self.device['is-userspace'] = 'no'
        self.flash('--apply', *args)
        self.assertFalse(self.writes)

    def test_vbmeta_order(self):
        args = self.vbmeta()
        first = ['--disable-verity', '--disable-verification', 'flash', 'vbmeta', args[1]]
        plan = self.flash('--dry-run', *args, ok=True).stdout
        self.assertLess(plan.index('flash vbmeta'), plan.index('flash system'))
        self.assertFalse(self.writes)
        self.flash('--apply', *args, ok=True)
        self.assertEqual(self.writes, [first, ['flash', 'system', str(self.image)], ['-w']])
        for option in ({'fail': first}, {'change_system': True}):
            self.device.pop('fail', None)
            self.device.update(option)
            self.flash('--apply', *args)
            self.assertEqual(self.writes, [first])

    def test_xiaomi_unlock(self):
        self.fastboot()
        self.device.update(product='angelican', unlocked='no')
        args = ['--expected-codename', 'angelican', '--apply', '--unlock-bootloader']
        p = self.flash(*args)
        self.assertIn('Mi Unlock', p.stderr)
        self.assertIn('Mi Account', p.stderr)
        self.assertFalse(self.writes)
        self.flash(*args, '--force-generic-unlock', ok=True)
        self.assertEqual(self.writes, [['flashing', 'unlock']])

    def test_wrong_device(self):
        self.fastboot()
        self.device['product'] = 'generic2'
        self.flash('--apply')
        self.assertFalse(self.writes)

    def test_wrong_hash(self):
        self.fastboot()
        for digest in ('0'*64, self.digest[:16]):
            self.flash('--apply', digest=digest)
            self.assertFalse(self.calls)

    def test_missing_image(self):
        self.image.unlink()
        self.flash('--apply')
        self.assertFalse(self.calls)

    def test_plan(self):
        self.fastboot()
        hashes = self.tmp / 'checks'
        hashes.write_text(self.digest.upper() + '  ' + self.image.name + '\n')
        for args in ([], ['--dry-run', '--sha256-file', str(hashes)]):
            self.assertIn('flash system', self.flash(*args, ok=True).stdout)
            self.assertFalse(self.writes)
        hashes.write_text(self.digest + '  other.img')
        self.flash('--apply', '--sha256-file', str(hashes))
        self.assertFalse(self.calls)

    def test_apply(self):
        self.fastboot()
        self.flash('--apply', ok=True)
        self.assertEqual(self.writes, [['flash', 'system', str(self.image)], ['-w']])
        self.assertTrue(all(c[1:3] == ['-s','ABC'] for c in self.calls if c[1] != 'devices'))

    def test_stop_after_failure(self):
        self.fastboot(fail=['flash', 'system', str(self.image)])
        self.flash('--apply')
        self.assertEqual(len(self.writes), 1)

    def test_device_changed(self):
        self.fastboot(swap=True)
        p = self.flash('--apply')
        self.assertIn('The device or bootloader state changed', p.stderr)
        self.assertFalse(self.writes)

    def test_multiple(self):
        self.fastboot(adb='DEF unauthorized')
        self.flash('--apply')
        self.assertFalse(self.writes)
        self.device = {'adb': 'ABC device\nDEF device'}
        self.invoke('provision-visor-android.sh', ok=False)
        self.assertFalse(self.writes)

    def test_locked(self):
        self.fastboot()
        for state in ('no','?'):
            self.device['unlocked'] = state
            self.flash('--apply')
            self.assertFalse(self.writes)
        self.device['unlocked'] = 'no'
        self.flash('--apply', '--unlock-bootloader', ok=True)
        self.assertEqual(self.writes, [['flashing', 'unlock']])

    def test_modes(self):
        self.fastboot(**{'is-logical:system':'yes', 'is-userspace':'no'})
        self.flash('--apply')
        self.assertFalse(self.writes)
        self.flash('--apply', mode='recovery')
        self.assertFalse(self.writes)
        self.device['partition-size:recovery'] = '0x10000'
        self.flash('--apply', mode='recovery', ok=True)
        self.assertEqual(self.writes, [['flash','recovery', str(self.image)]])
        self.image = self.image.with_suffix('.zip')
        self.image.write_bytes(b'fixture')
        self.flash('--apply', mode='factory')
        self.assertFalse(self.writes)
        with zipfile.ZipFile(self.image, 'w') as archive:
            archive.writestr('android-info.txt', 'require board=generic')
            archive.writestr('boot.img', 'fixture')
        self.digest = hashlib.sha256(self.image.read_bytes()).hexdigest()
        self.flash('--apply', mode='factory', ok=True)
        self.assertEqual(self.writes, [['-w', 'update', str(self.image)]])

    def test_provision(self):
        name = 'provision-visor-android.sh'
        self.assertIn('com.termux', self.invoke(name, '--dry-run').stdout)
        self.assertFalse(self.calls)
        self.device['adb'] = 'ABC device'
        self.invoke(name, '--push-linux-setup', '--registry-export', SAMPLE)
        self.assertEqual(len([c for c in self.writes if c[0] == 'push']), 5)
        self.assertTrue(any('private_dns_mode' in c for c in self.writes))
        self.assertFalse(any('disable-user' in c for c in self.writes))
        (self.tmp / 'com.termux.api.apk').write_bytes(b'test')
        aapt = self.tmp / 'aapt'
        aapt.write_text("#!/bin/sh\necho \"package: name='other'\"\n")
        aapt.chmod(0o755)
        self.invoke(name, '--apk-dir', self.tmp, '--skip-hardening', ok=False)
        self.assertFalse(any(c[0] == 'install' for c in self.writes))
        aapt.write_text("#!/bin/sh\necho \"package: name='com.termux.api'\"\n")
        self.invoke(name, '--apk-dir', self.tmp, '--skip-hardening')
        self.assertEqual([c for c in self.writes if c[0] == 'install'],
                         [['install', '-r', str(self.tmp / 'com.termux.api.apk')]])
        self.invoke(name, '--skip-apk', '--skip-hardening')
        self.assertFalse(self.writes)

    def test_strict_dns(self):
        self.device = {'adb':'ABC device', 'dns':'hostname'}
        self.invoke('provision-visor-android.sh', '--skip-apk')
        self.assertFalse(any('put' in c and 'private_dns_mode' in c for c in self.writes))
        self.invoke('provision-visor-android.sh', '--skip-apk', '--dns-host', 'dns.example.org')
        self.assertIn('hostname', self.writes[1])
        self.invoke('provision-visor-android.sh', '--dns-host', 'bad;command', ok=False)
        self.assertFalse(self.calls)

    def test_adb_plan_only(self):
        self.device = {'adb':'ABC device', 'ro.product.device':'generic', 'ro.boot.flash.locked':'0'}
        self.flash('--dry-run', ok=True)
        self.flash('--apply')
        self.assertFalse(self.writes)

    def test_no_implicit_apply(self):
        self.fastboot()
        for args in [('--app',), ('--apply', '--dry-run'), ('--apply', '--unlock-bootloader')]:
            self.flash(*args)
            self.assertFalse(self.writes)

    def test_setup(self):
        for mode, distro in [('chroot', 'alpine'), ('proot', 'debian')]:
            p = self.invoke('visor-linux-setup.sh', '--mode', mode, '--distro', distro, '--dry-run')
            self.assertIn('esptool', p.stdout)
            self.assertIn('openssl', p.stdout)
            self.assertFalse((self.tmp / '.config').exists())
        self.invoke('visor-linux-setup.sh', '--distro', 'other', ok=False)
        stop = self.tmp / '.config/visor-android/ESTOP'
        stop.parent.mkdir(parents=True)
        stop.touch()
        self.assertIn('ESTOP', self.invoke('visor-linux-setup.sh', ok=False).stderr)

    def test_guest_plan(self):
        plan = self.invoke('visor-linux-setup.sh', '--dry-run', '--distro', 'alpine',
                           PREFIX=str(self.tmp / 'com.termux/files/usr')).stdout
        self.assertIn('proot-distro login', plan)
        self.assertIn('apk add', plan)
        source = (SCRIPTS / 'visor-linux-setup.sh').read_text()
        launcher = source.split("<<'PY'\n", 1)[1].split('\nPY\n', 1)[0]
        tree = ast.parse(launcher)
        compile(tree, 'visor-pwa', 'exec')
        self.assertIn("('127.0.0.1', 8443)", launcher)
        self.assertIn('send_error(503)', launcher)

    def test_registry_bad_input(self):
        path = self.tmp / 'invalid.yaml'
        path.write_text('devices:\n  - name: !invalid HIDDEN\n')
        p = self.invoke('visor-registry.py', '--index', path, 'stats', ok=False)
        self.assertNotIn('HIDDEN', p.stdout + p.stderr)

    def test_app_catalog(self):
        lines = (CONFIG / 'fdroid-apps.txt').read_text().splitlines()
        packages = set()
        for line in lines:
            if line.startswith('#'):
                continue
            package, category, role, source = line.split('|')
            self.assertRegex(package, r'^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+$')
            self.assertTrue(category and role and source)
            self.assertNotIn(package, packages)
            packages.add(package)
        self.assertTrue({'com.termux', 'com.termux.api', 'com.termux.boot',
                         'org.fdroid.fdroid', 'helium314.keyboard'} <= packages)

    def registry(self, *args, **kw):
        return self.invoke('visor-registry.py', *args, **kw).stdout

    def test_registry(self):
        self.assertIn('flipper-demo', self.registry('search', 'flipper', VISOR_REGISTRY_INDEX=str(SAMPLE)))
        self.assertIn('5', self.registry('--index', SAMPLE, 'stats'))
        self.assertIn('303a:1001', self.registry('--index', SAMPLE, 'show', 'hw-signer-1'))
        self.registry('--index', SAMPLE, 'show', 'absent', ok=False)

    def test_yaml_redaction(self):
        source = self.tmp / 'devices.yaml'
        source.write_text('devices:\n  - id: board\n    name: Café watch\n    tags: [watch, oled]\n'
                          '    network:\n      password: HIDDEN\n    pin: HIDDEN\n'
                          '    notes: HIDDEN\n    description: wifi=HIDDEN\n')
        out = self.tmp / 'result.json'
        self.registry('--index', source, 'export-sanitized', out)
        public = json.loads(out.read_text())
        self.assertNotIn('HIDDEN', str(public))
        self.assertIn('Café watch', self.registry('--index', out, 'search', 'OLED'))
        self.assertNotIn('HIDDEN', self.registry('--index', source, 'show', 'CAFÉ WATCH'))

    def test_public_only(self):
        source = self.tmp / 'index.json'
        records = {str(i): {'name': 'Board', 'api_key': 'HIDDEN', 'private_key':'HIDDEN',
                            'token': 'HIDDEN', 'ssid': 'HIDDEN', 'secret': 'HIDDEN',
                            'tags': ['usb', {'wifi': 'HIDDEN'}]} for i in range(221)}
        source.write_text(json.dumps({'devices': records}))
        self.assertIn('221', self.registry('--index', source, 'stats'))
        self.assertNotIn('HIDDEN', self.registry('--index', source, 'search', 'board'))
        self.registry('--index', source, 'export-sanitized', source, ok=False)
        self.assertEqual(json.loads(source.read_text())['devices'], records)

    def test_shell(self):
        for path in SCRIPTS.glob('*.sh'):
            self.assertTrue(os.access(path, os.X_OK))
            self.assertIn('set -euo pipefail', path.read_text())
            subprocess.run(['bash','-n',path], check=True)

    def test_udev(self):
        ids = set()
        for line in (CONFIG / 'udev-visor-devices.rules').read_text().splitlines():
            if not line or line.startswith('#'):
                continue
            self.assertRegex(line, r'^SUBSYSTEM=="(usb|tty)", (?:ENV\{DEVTYPE\}=="usb_device", )?'
                             r'ATTRS?\{idVendor\}=="[0-9a-f]{4}", ATTRS?\{idProduct\}=="[0-9a-f]{4}", '
                             r'MODE="0660", GROUP="plugdev", TAG\+="uaccess"(, SYMLINK\+="visor-\w+")?$')
            ids.add(':'.join(re.findall('"([0-9a-f]{4})"', line)[:2]))
        self.assertTrue(set('303a:1001 303a:1002 303a:0002 0483:5740 0483:df11 10c4:ea60 10c4:ea70 '
                            '1a86:7523 1a86:55d4 0403:6001 0403:6010 0403:6014'.split()) <= ids)

    def test_artwork(self):
        def png(data, size):
            self.assertEqual(data[:8], b'\x89PNG\r\n\x1a\n')
            self.assertEqual(struct.unpack('>II', data[16:24]), size)
            pos, chunks = 8, {}
            while pos < len(data):
                n, tag = struct.unpack('>I4s', data[pos:pos+8])
                end = pos+8+n
                self.assertEqual(zlib.crc32(data[pos+4:end]), struct.unpack('>I',data[end:end+4])[0])
                chunks[tag] = data[pos+8:end]
                pos = end+4
            self.assertIn(b'IEND', chunks)
            self.assertEqual(len(zlib.decompress(chunks[b'IDAT'])), (size[0]+1)*size[1])

        wall = self.tmp/'home.png'
        builder = 'build-bootanimation.py'
        archive = self.tmp/'bootanimation.zip'
        for width, height, fps in [(720,1600,24), (320,560,12)]:
            if width == 720:
                self.invoke(builder, '--wallpaper', wall)
            else:
                cmd = [sys.executable,'-I','-S',SCRIPTS/builder,'--width',str(width),'--height',str(height),
                       '--fps',str(fps),'--out',archive,'--wallpaper',wall]
                subprocess.run(cmd, check=True, env=self.env, cwd=self.tmp, capture_output=True)
            png(wall.read_bytes(), (width,height))
            with zipfile.ZipFile(archive) as z:
                self.assertTrue(all(i.compress_type == zipfile.ZIP_STORED for i in z.infolist()))
                self.assertIsNone(z.testzip())
                self.assertEqual(z.read('desc.txt').decode(),
                                 f'{width} {height} {fps}\np 1 0 part0\np 0 0 part1\n')
                for part in ('part0/', 'part1/'):
                    frames = [z.read(n) for n in z.namelist() if n.startswith(part)]
                    self.assertGreater(len(set(frames)), 2)
                    for frame in frames:
                        png(frame, (width,height))

    def test_profiles(self):
        exe = 'visor-mode.sh'
        state = self.tmp/'state.json'
        custom = self.tmp/'cfg.yaml'
        values = json.loads((CONFIG/'agent-runtime.example.yaml').read_text())
        values['profiles']['unlock']['selectable_models'].append('provider/local-7b')
        custom.write_text(json.dumps(values))
        opts = ['--config',custom,'--state',state]
        env = dict(VISOR_BRIDGE_URL='PRIVATE_MARKER', VISOR_BRIDGE_AUTH='PRIVATE_MARKER')
        def status():
            p = self.invoke('visor-mode.py', 'status', '--json', *opts, **env)
            self.assertNotIn('PRIVATE_MARKER',p.stdout)
            return json.loads(p.stdout)
        self.assertEqual(status()['model'], MODELS[1])
        models = json.loads(self.invoke(exe,*opts,'models','--json').stdout)
        self.assertEqual(set(models['standard']),set(MODELS))
        self.assertIn('provider/local-7b',models['unlock'])
        change = [*opts,'set','unlock','--model','provider/local-7b']
        self.invoke(exe,*change,'--dry-run')
        self.invoke(exe,*opts,'set','standard','--model','provider/local-7b',ok=False)
        self.assertFalse(state.exists())
        self.invoke(exe,*change,**env)
        self.assertEqual(state.stat().st_mode & 0o777, 0o600)
        self.assertNotIn('PRIVATE_MARKER',state.read_text())
        self.assertEqual(status(), dict(mode='unlock',model='provider/local-7b',endpoint_env='VISOR_BRIDGE_URL',
                                        reload_needed=True,estop='CLEAR'))
        self.invoke(exe,*opts,'set','standard','--model',MODELS[0])
        self.assertEqual(status()['model'], MODELS[0])
        self.invoke(exe,*opts,'set','unlock','--model','custom/openai-compatible')
        self.assertEqual(status()['endpoint_env'],'VISOR_CUSTOM_URL')
        custom.write_text('{}')
        self.invoke(exe,'status',*opts,ok=False)

    def test_reload_and_stop(self):
        exe = 'visor-mode.sh'
        flag = self.tmp/'paused'
        marker = self.tmp/'ran'
        runner = self.tmp/'reload'
        runner.write_text('#!/bin/sh\necho PRIVATE_MARKER\ntest -s "$VISOR_STATE" && touch ran\n')
        runner.chmod(0o700)
        env = dict(ESTOP_PATHS=os.pathsep.join(map(str,[self.tmp/'missing',flag])))
        def status():
            return json.loads(self.invoke(exe,'status','--json',**env).stdout)
        reload = ['--reload-cmd',str(runner)]
        self.invoke(exe,'set','unlock',*reload,'--dry-run',**env)
        self.assertFalse(marker.exists())
        self.invoke(exe,'set','unlock','--reload-cmd','true; touch ran',ok=False,**env)
        self.invoke(exe,'set','unlock','--reload-cmd','/bin/sh -c true',ok=False,**env)
        self.invoke(exe,'--state',flag,'set','standard',ok=False,**env)
        self.assertFalse(flag.exists())
        self.assertFalse(marker.exists())
        p = self.invoke(exe,'set','unlock',*reload,**env)
        self.assertNotIn('PRIVATE_MARKER',p.stdout)
        self.assertTrue(marker.exists())
        marker.unlink()
        self.assertFalse(status()['reload_needed'])
        flag.touch()
        self.assertEqual(status()['estop'],'ACTIVE')
        for args in [['unlock'],['unlock','--dry-run'],['standard',*reload]]:
            self.assertIn('ESTOP', self.invoke(exe,'set',*args,ok=False,**env).stderr)
        self.assertFalse(marker.exists())
        self.assertEqual(status()['mode'],'unlock')
        self.invoke(exe,'set','standard',**env)
        self.assertTrue(status()['reload_needed'])
        flag.unlink()
        self.invoke(exe,'set','standard','--reload-cmd','false',ok=False,**env)
        self.assertTrue(status()['reload_needed'])
        flag.symlink_to(self.tmp/'absent')
        self.assertEqual(status()['estop'],'ACTIVE')

    def test_doctor(self):
        flag = self.tmp/'stop'
        def report(expected):
            p = self.invoke('visor-doctor.sh','--json',ESTOP_PATHS=str(flag))
            data = json.loads(p.stdout)
            self.assertTrue(data['ok'])
            self.assertEqual(data['device']['state'],expected)
            self.assertEqual(data['mode']['mode'],'standard')
            self.assertTrue(all(data['tools'].values()))
            self.assertTrue(all(data['integrity'].values()))
            self.assertEqual(data['hygiene']['findings'],0)
            self.assertFalse(self.writes)
            return data
        self.assertEqual(report('none')['estop'],'CLEAR')
        text = self.invoke('visor-doctor.sh', ESTOP_PATHS=str(flag)).stdout
        self.assertIn('ESTOP CLEAR', text)
        self.assertNotIn('read-only', text)
        self.assertIn('Reload required no', text)
        self.device = {'adb':'ABC unauthorized'}
        self.assertFalse(report('unauthorized')['adb_ready'])
        flag.touch()
        self.fastboot()
        self.assertEqual(report('fastboot')['estop'],'ACTIVE')
        text = self.invoke('visor-doctor.sh', ESTOP_PATHS=str(flag)).stdout
        self.assertIn('ESTOP ACTIVE read-only', text)
        self.device = {'adb':'ABC device'}
        self.assertTrue(report('online')['read_only'])
        self.assertFalse((self.tmp/'.config').exists())
        flag.unlink()
        self.assertTrue(report('online')['adb_ready'])
        self.device = {'adb':'ABC device\nDEF unauthorized'}
        p = self.invoke('visor-doctor.sh','--json',ok=False)
        self.assertEqual(json.loads(p.stdout)['device']['state'],'error')

    def test_doctor_fail_closed(self):
        stop = self.tmp/'paused'
        stop.touch()
        state = self.tmp/'.config/visor-android/active-mode.json'
        state.parent.mkdir(parents=True)
        state.write_text('broken')
        p = self.invoke('visor-doctor.sh','--json',ESTOP_PATHS=str(stop),ok=False)
        data = json.loads(p.stdout)
        self.assertEqual(data['estop'],'ACTIVE')
        self.assertTrue(data['read_only'])
        self.assertEqual(state.read_text(),'broken')
        state.unlink()
        (self.tmp/'fixture.txt').symlink_to(self.tmp/'missing')
        p = self.invoke('visor-doctor.sh','--json',ESTOP_PATHS=str(stop),ok=False)
        self.assertGreater(json.loads(p.stdout)['hygiene']['findings'],0)

    def test_connectors(self):
        cfg = json.loads((CONFIG/'connectors.example.yaml').read_text())
        runtime = json.loads((CONFIG/'agent-runtime.example.yaml').read_text())
        self.assertEqual(cfg['mesh']['public_ports'], [])
        for name in ['inbound','mac_host']:
            self.assertFalse(cfg[name]['enabled'])
            self.assertTrue(cfg[name]['require_estop_clear'])
        self.assertEqual(cfg['hardware_bus']['registry']['target_count'],221)
        self.assertEqual(cfg['hardware_bus']['hw_signer']['usb'],'303a:1001')
        self.assertEqual(runtime['os_access']['default_tier'],0)
        self.assertEqual(runtime['orchestrator']['minimal_local']['target_rss_mb_below'],40)
        self.assertEqual(runtime['voice']['router'],dict(fast=MODELS[1],planning=MODELS[0]))
        self.assertEqual(runtime['profiles']['standard']['planning_model'],MODELS[0])
        self.device = {'adb':'ABC device'}
        self.invoke('provision-visor-android.sh','--skip-apk','--skip-hardening',
                    '--push-linux-setup','--push-runtime')
        self.assertEqual({Path(c[1]).name for c in self.writes if c[0]=='push'},
                         {'visor-mode.py','visor-mode.sh','visor-linux-setup.sh','visor-registry.py',
                          'agent-runtime.example.yaml','connectors.example.yaml','udev-visor-devices.rules'})

    def test_policy(self):
        text = (CONFIG / 'agent-runtime.example.yaml').read_text()
        for word in MODELS + ['~/.hermes/ESTOP','~/.config/visor-android/ESTOP','read_only','eFuse']:
            self.assertIn(word, text)


class PublicKit(unittest.TestCase):
    def test_community_files(self):
        required = [
            'LICENSE', 'README.md', 'ARCHITECTURE.md', 'TUTORIAL.md', 'CONTRIBUTING.md',
            'CODE_OF_CONDUCT.md', 'SECURITY.md', 'ROADMAP.md', 'docs/RESEARCH.md',
            '.github/workflows/ci.yml', '.github/PULL_REQUEST_TEMPLATE.md',
            '.github/ISSUE_TEMPLATE/device-profile.md',
            '.github/ISSUE_TEMPLATE/hardware-connector.md',
            '.github/ISSUE_TEMPLATE/feature-request.md',
            '.github/ISSUE_TEMPLATE/bug-report.md',
        ]
        for name in required:
            with self.subTest(name=name):
                path = ROOT / name
                self.assertTrue(path.is_file() and not path.is_symlink())
                self.assertTrue(path.read_text(encoding='utf-8').strip())

    def test_brand_assets(self):
        for kind, limit in [('logo', 5120), ('banner', 10240)]:
            with self.subTest(kind=kind):
                path = ROOT / 'assets' / f'visoros-{kind}.svg'
                self.assertTrue(path.is_file() and not path.is_symlink())
                self.assertLess(path.stat().st_size, limit)
                svg = ET.parse(path).getroot()
                self.assertEqual(svg.tag, '{http://www.w3.org/2000/svg}svg')
                self.assertIn('viewBox', svg.attrib)

    def test_docs(self):
        for name in ('README.md', 'ARCHITECTURE.md', 'TUTORIAL.md'):
            self.assertIn(NOTICE, (ROOT / name).read_text())
        for path in ROOT.rglob('*.md'):
            if '.git' in path.relative_to(ROOT).parts:
                continue
            self.assertFalse(path.is_symlink())
            doc = path.read_text(encoding='utf-8')
            self.assertNotRegex(doc, CYRILLIC, path.name)
            self.assertNotRegex(doc, r'\]\([^)]*-RU\.md', path.name)
            self.assertFalse(path.name.endswith('-RU.md'), path.name)
            for link in re.findall(r'\]\((?!https?://)([^)#]+)', doc):
                self.assertTrue((path.parent / link).is_file(), (path.name, link))

    def test_english_readme_and_previews(self):
        doc = (ROOT / 'README.md').read_text(encoding='utf-8')
        self.assertIn('assets/visoros-banner.svg', doc.splitlines()[0])
        self.assertIn('```mermaid', doc)
        self.assertIn('```bash', doc)
        provision, = (ROOT / 'scripts').glob('provision-*.sh')
        for name in ('detect-device', 'visor-doctor', 'wipe-and-flash',
                     provision.name, 'build-bootanimation', 'visor-mode'):
            self.assertIn('./scripts/' + name, doc)
        for guide in ('ARCHITECTURE.md', 'TUTORIAL.md'):
            self.assertIn('](' + guide + ')', doc)
        previews = set()
        for tag in re.findall(r'<img\b[^>]*>', doc):
            source = re.search(r'src="(assets/[^"]+\.svg)"', tag)
            if source:
                self.assertRegex(tag, r'alt="[^"]*[a-zA-Z][^"]*"')
                previews.add(source.group(1))
        self.assertGreaterEqual(len(previews), 3)
        for name in sorted(previews | {'assets/visoros-banner.svg'}):
            with self.subTest(name=name):
                path = ROOT / name
                self.assertTrue(path.is_file() and not path.is_symlink())
                svg = ET.parse(path).getroot()
                self.assertEqual(svg.tag, '{http://www.w3.org/2000/svg}svg')
                self.assertIn('viewBox', svg.attrib)
                text = ' '.join(svg.itertext())
                self.assertRegex(text, '[A-Za-z]{3}')
                self.assertNotRegex(text, CYRILLIC)

    def test_english_cli_and_examples(self):
        paths = [SAMPLE, *SCRIPTS.glob('*.py'), *SCRIPTS.glob('*.sh')]
        for path in paths:
            with self.subTest(name=path.name):
                self.assertNotRegex(path.read_text(encoding='utf-8'), CYRILLIC)

    def test_hygiene(self):
        # Join at runtime so constant folding cannot put these strings in bytecode.
        banned = [b''.join(parts).lower() for parts in [
            (b'HMQC99', b'XGTSYXLV65'), (b'4c502ab8', b'b6ec2b30'),
            (b'Seul', b'ke'), (b'ssh', b'lg'), (b'/Use', b'rs/'),
            (b'/Use', b'rs/ssh', b'lg'), (b'/Use', b'rs/ssh', b'lg/DA', b'TA'),
            (b'Fab', b'ric'), (b'agent', b'.env'), (b'BEGIN ', b'PRIVATE KEY'),
            (b'ghp', b'_'), (b'sk', b'-'),
        ]]
        banned.append(chr(8212).encode())
        total = 0
        for path in ROOT.rglob('*'):
            relative = path.relative_to(ROOT)
            if relative.parts[0] == '.git':
                continue
            self.assertFalse(path.is_symlink(), relative)
            data = os.fsencode(relative)
            if not path.is_dir():
                self.assertTrue(path.is_file(), relative)
                self.assertFalse(path.name.startswith(('.env', 'id_rsa', 'id_ed25519'))
                                 or path.suffix in {'.key', '.pem', '.env'}, relative)
                total += path.stat().st_size
                self.assertLess(total, 1_000_000)
                content = path.read_bytes()
                if path.suffix == '.pyc':
                    # The interpreter records the checkout in co_filename.
                    content = content.replace(os.fsencode(ROOT), b'')
                data += b'\0' + content
            lower = data.lower()
            self.assertFalse(any(word in lower for word in banned), relative)


if __name__ == '__main__':
    unittest.main()
