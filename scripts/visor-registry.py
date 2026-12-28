#!/usr/bin/env python3
"""Offline public inventory. Accept JSON and a deliberately small data-only YAML subset."""
import argparse
import ast
from collections import Counter
import json
import os
from pathlib import Path
import re
import sys

PUBLIC = ('id', 'name', 'type', 'category', 'manufacturer', 'vendor', 'model',
          'board', 'chip', 'firmware', 'protocol', 'usb', 'vid', 'pid', 'vid_pid',
          'tags', 'interfaces', 'quantity', 'status')
UNSAFE = re.compile(
    r'(?:ssid|pass(?:word|phrase)|api[_ -]?key|private[_ -]?key|secret|token|'
    r'\bpin\b|credential|bearer|authorization|wi-?fi\s*[:=]|'
    r'(?:gh[pousr]_|s[k]-|AKIA)[A-Za-z0-9_-]{6,}|'
    r'[\x00-\x1f\\@~]|(?:^|\s)/|://|\.\./|[A-Za-z0-9_+-]{40,})', re.I)


def scalar(raw):
    raw = raw.strip()
    if not raw or raw in ('null', '~'):
        return None
    if raw[0] in ('"', "'"):
        value = ast.literal_eval(raw)
        if not isinstance(value, str):
            raise ValueError
        return value
    if raw.startswith('[') and raw.endswith(']'):
        return [scalar(v) for v in raw[1:-1].split(',') if v.strip()]
    if raw.startswith('{'):
        return json.loads(raw)
    if raw[0] in '|>&*!%':
        raise ValueError
    return raw


def simple_yaml(text):
    """Expand compact sequence mappings, then parse each indentation block."""
    lines = []
    for line in text.splitlines():
        if '\t' in line:
            raise ValueError
        line = re.sub(r'(^|\s)#.*$', '', line).rstrip()
        if not line or line in ('---', '...'):
            continue
        body = line.lstrip()
        depth = len(line) - len(body)
        if re.match(r'^-\s+[\w.-]+:(?:\s|$)', body):
            lines.append((depth, '-'))
            depth += len(body) - len(body[1:].lstrip())
            body = body[1:].lstrip()
        lines.append((depth, body))

    def block(i, level):
        seq = lines[i][1].split()[0] == '-'
        data = [] if seq else {}
        while i < len(lines) and lines[i][0] == level:
            item = lines[i][1]
            if (item.split()[0] == '-') != seq:
                break
            i += 1
            if seq:
                raw = item[1:].strip()
            else:
                key, sep, raw = item.partition(':')
                key = key.strip().strip('"\'')
                if not sep or not key or key in data:
                    raise ValueError
                raw = raw.strip()
            if not raw and i < len(lines) and (lines[i][0] > level or
                    (not seq and lines[i][0] == level and lines[i][1].split()[0] == '-')):
                value, i = block(i, lines[i][0])
            else:
                value = scalar(raw)
            if seq:
                data.append(value)
            else:
                data[key] = value
        return data, i

    if not lines:
        raise ValueError
    result, end = block(0, lines[0][0])
    if end != len(lines):
        raise ValueError
    return result


def safe(value):
    if isinstance(value, (int, float)):
        return value
    if isinstance(value, str) and len(value) <= 128 and not UNSAFE.search(value):
        return value.strip()
    return None


def sanitize(row):
    public = {}
    for key in PUBLIC:
        value = row.get(key)
        if key in ('tags', 'interfaces') and isinstance(value, list):
            value = [safe(v) for v in value if safe(v) is not None]
        elif key == 'usb' and isinstance(value, dict):
            value = {k: safe(value[k]) for k in ('vid', 'pid', 'vid_pid')
                     if safe(value.get(k)) is not None}
        else:
            value = safe(value)
        if value is not None:
            public[key] = value
    if not (public.get('id') or public.get('name')):
        raise ValueError
    return public


def load(path):
    text = path.read_text(encoding='utf-8-sig')
    obj = json.loads(text) if text.lstrip().startswith(('[', '{')) else simple_yaml(text)
    if isinstance(obj, dict):
        for key in ('devices', 'items', 'entries', 'records'):
            if key in obj:
                obj = obj[key]
                break
    if isinstance(obj, dict):
        obj = [dict({'id': key}, **value) for key, value in obj.items()]
    if not isinstance(obj, list) or not all(isinstance(v, dict) for v in obj):
        raise ValueError
    return [sanitize(v) for v in obj]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--index', type=Path, default=os.getenv(
        'VISOR_REGISTRY_INDEX', '~/.config/visor-android/registry.json'))
    sub = parser.add_subparsers(dest='command', required=True)
    for name in ('show', 'search'):
        sub.add_parser(name).add_argument('query')
    sub.add_parser('stats')
    sub.add_parser('export-sanitized').add_argument('output', type=Path)
    args = parser.parse_args()
    rows = load(args.index.expanduser())
    if args.command == 'stats':
        result = {'total': len(rows), 'categories': Counter(
            str(r.get('category') or r.get('type') or 'other') for r in rows)}
    elif args.command == 'export-sanitized':
        with args.output.open('x', encoding='utf-8') as stream:
            json.dump({'devices': rows}, stream, ensure_ascii=False, indent=2, allow_nan=False)
            stream.write('\n')
        result = {'exported': len(rows)}
    elif args.command == 'show':
        matches = [r for r in rows if any(str(r[k]).casefold() == args.query.casefold()
                                         for k in ('id', 'name') if k in r)]
        if len(matches) != 1:
            sys.exit('No unique match. Run search and use the exact device ID.')
        result = matches[0]
    else:
        query = args.query.casefold()
        result = [r for r in rows if query in json.dumps(list(r.values()), ensure_ascii=False).casefold()]
    print(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False))


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, TypeError, SyntaxError, RecursionError):
        sys.exit('Could not read the index or export it. Check the format and choose a new output file.')
