#!/usr/bin/env python3
"""Select a local runtime profile. Never resolve provider environment names."""
import argparse
import fcntl
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tempfile

HOME = Path.home() / '.config/visor-android'
EXAMPLE = Path(__file__).resolve().parents[1] / 'android-configs/agent-runtime.example.yaml'
DEFAULT = EXAMPLE if EXAMPLE.is_file() else HOME / 'agent-runtime.yaml'
MODES = ('standard', 'unlock')


FLAGS = os.getenv('ESTOP_PATHS', '~/.hermes/ESTOP:~/.config/visor-android/ESTOP').split(os.pathsep)


def stopped():
    for name in FLAGS:
        if not name.strip():
            return True
        try:
            Path(name).expanduser().lstat()
            return True
        except FileNotFoundError:
            continue
        except (OSError, RuntimeError):
            return True
    return False


def unique(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError
    return result


def profiles(path):
    cfg = json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=unique)
    defaults, routes = {}, {}
    overrides = cfg.get('selectable_models', {})
    for mode in MODES:
        profile = cfg['profiles'][mode]
        names = profile['selectable_models']
        default = profile['default_model']
        if not isinstance(names, list) or default not in names or len(set(names)) != len(names):
            raise ValueError
        defaults[mode] = default
        routes[mode] = {}
        for name in names:
            if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_./:+-]{0,159}', name) or '://' in name:
                raise ValueError
            route = {**profile, **overrides.get(name, {})}
            for field in ('endpoint_env', 'api_key_env'):
                if not re.fullmatch('[A-Z_][A-Z_0-9]*', route[field]):
                    raise ValueError
            routes[mode][name] = route['endpoint_env']
        if profile.get('planning_model', default) not in names:
            raise ValueError
    return defaults, routes


def save(path, data):
    with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            json.dump(data, f)
            f.write('\n')
            f.flush()
            os.fsync(f.fileno())
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)


def options():
    common = argparse.ArgumentParser(add_help=False, argument_default=argparse.SUPPRESS)
    common.add_argument('--config', type=Path)
    common.add_argument('--state', type=Path)
    parser = argparse.ArgumentParser(parents=[common], allow_abbrev=False)
    sub = parser.add_subparsers(dest='action', required=True)
    for name in ('models', 'status', 'set'):
        p = sub.add_parser(name, parents=[common], allow_abbrev=False)
        if name == 'set':
            p.add_argument('mode', choices=MODES)
            p.add_argument('--model')
            p.add_argument('--reload-cmd', help='Trusted local command to run without a shell')
            p.add_argument('--dry-run', action='store_true')
        else:
            p.add_argument('--json', action='store_true')
    return parser.parse_args()


def show(data, as_json):
    if as_json:
        print(json.dumps(data, ensure_ascii=False))
    else:
        for key, value in data.items():
            print(key, ', '.join(value) if isinstance(value, list) else value)


def guard(mode, reload):
    if stopped() and (mode == 'unlock' or reload):
        sys.exit('ESTOP ACTIVE. Switching to unlock mode and reloading are blocked.')


def main():
    args = options()
    config = getattr(args, 'config', DEFAULT).expanduser()
    path = getattr(args, 'state', HOME / 'active-mode.json').expanduser()
    defaults, routes = profiles(config)
    if args.action == 'models':
        show({m: list(routes[m]) for m in MODES}, args.json)
        return
    if path.is_symlink() or path.resolve() == config.resolve() or (path.exists() and not path.is_file()):
        raise ValueError
    if args.action == 'status':
        try:
            state = json.loads(path.read_text(), object_pairs_hook=unique)
        except FileNotFoundError:
            state = dict(mode='standard', model=defaults['standard'], reload_needed=False)
        mode, model = state['mode'], state['model']
        endpoint = routes[mode][model]
        if not isinstance(state['reload_needed'], bool):
            raise ValueError
        show(dict(mode=mode, model=model, endpoint_env=endpoint,
                  estop='ACTIVE' if stopped() else 'CLEAR',
                  reload_needed=state['reload_needed'] or state.get('endpoint_env', endpoint) != endpoint),
             args.json)
        return
    if any(path.resolve() == Path(name).expanduser().resolve() for name in FLAGS if name):
        sys.exit('The ESTOP flag cannot serve as the state file.')
    mode = args.mode
    model = defaults[mode] if args.model is None else args.model
    if model not in routes[mode]:
        sys.exit('Model unavailable in this mode. Run models to see the available options.')
    command = []
    if args.reload_cmd is not None:
        command = shlex.split(args.reload_cmd)
        if (not command or not all(re.fullmatch(r'[a-zA-Z0-9_@./:+-]+', s) for s in command)
                or Path(command[0]).name in ('sh','bash','dash','zsh','fish','env','sudo')
                or any(s in ('-c', '-e', '--eval') for s in command[1:])):
            sys.exit('Use a trusted handler without a shell or control characters.')
    guard(mode, command)
    data = dict(mode=mode, model=model, endpoint_env=routes[mode][model], reload_needed=True)
    print('PLAN' if args.dry_run else 'SET', mode, model, data['endpoint_env'])
    print('RELOAD', command[0] if command else 'orchestrator reload required')
    if args.dry_run:
        return
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(path.parent, os.O_RDONLY)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        guard(mode, command)
        save(path, data)
        if command:
            guard(mode, command)
            try:
                subprocess.run(command, check=True, timeout=30, stdin=subprocess.DEVNULL,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                               env=dict(HOME=str(Path.home()), PATH=os.defpath,
                                        VISOR_STATE=str(path.absolute()), VISOR_CONFIG=str(config.absolute()),
                                        ESTOP_PATHS=os.pathsep.join(FLAGS)))
            except (OSError, subprocess.SubprocessError):
                sys.exit('Profile saved. Could not confirm the reload.')
            guard(mode, command)
            save(path, dict(data, reload_needed=False))
    finally:
        os.close(fd)


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RuntimeError):
        sys.exit('Profile error. Check the configuration, state file and permissions.')
