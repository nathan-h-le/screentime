#!/usr/bin/env python3
"""Tạo ScreenTime/Localizable.xcstrings và AppShortcuts.xcstrings từ tools/translations.py.

Quét mã Swift để tìm mọi chuỗi hiển thị (tiếng Anh là khoá gốc) và báo khoá nào còn thiếu bản dịch.
Chạy: python3 ios/tools/l10n.py  (thêm --list để in các khoá tìm thấy)
"""
import json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ScreenTime')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from translations import T, SHORTCUT_PHRASES  # noqa: E402

CALLS = r'(?:\bL|\bText|\bButton|\bLabel|\bSection|\bLabeledContent|\bPicker|\bTab|\bTextField|navigationTitle|ContentUnavailableView|DatePicker|DisclosureGroup|accessibilityLabel|accessibilityHint|confirmationDialog|SharePreview|\.alert|IntentDescription|Summary)\(\s*'
LIT = r'"((?:[^"\\]|\\.)*)"'
PATTERNS = [
    re.compile(CALLS + LIT),
    re.compile(r'(?:title|description|shortTitle):\s*' + LIT),
    re.compile(r'^\s*' + LIT + r'\s*$', re.M),  # chuỗi đứng riêng (lỗi của intent)
]
SKIP = {'ScreenTime', 'ScreenTime CSV', 'OK', '•', ''}


def to_key(lit: str) -> str:
    lit = re.sub(r'\\\(\\\.\$(\w+)\)', r'${\1}', lit)  # tham số intent trong Summary
    out, i = '', 0
    while i < len(lit):
        if lit.startswith('\\(', i):  # \( ... ) có thể lồng ngoặc
            depth, j = 1, i + 2
            while j < len(lit) and depth:
                if lit[j] == '(':
                    depth += 1
                elif lit[j] == ')':
                    depth -= 1
                j += 1
            out += '%@'
            i = j
        elif lit.startswith('\\"', i):
            out += '"'
            i += 2
        else:
            out += lit[i]
            i += 1
    return out


def scan():
    keys = set()
    for dp, _, files in os.walk(ROOT):
        for f in files:
            if not f.endswith('.swift'):
                continue
            src = open(os.path.join(dp, f), encoding='utf-8').read()
            if f == 'Intents.swift':
                # cụm từ App Shortcuts nằm ở file riêng
                src = re.sub(r'phrases:\s*\[.*?\]', '', src, flags=re.S)
            for p in PATTERNS:
                for m in p.finditer(src):
                    k = to_key(m.group(1))
                    if k not in SKIP and not k.startswith('st.') and re.search(r'[A-Za-z]', k):
                        keys.add(k)
    return keys


def unit(v):
    return {'stringUnit': {'state': 'translated', 'value': v}}


def write(path, table, keys):
    data = {'sourceLanguage': 'en', 'strings': {}, 'version': '1.0'}
    for k in sorted(keys):
        tr = table.get(k)
        entry = {'extractionState': 'manual'}
        if tr:
            entry['localizations'] = {lang: unit(v) for lang, v in tr.items()}
        data['strings'][k] = entry
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2, sort_keys=False)
        fh.write('\n')


def main():
    keys = scan()
    if '--list' in sys.argv:
        print('\n'.join(sorted(keys)))
        return
    missing = [k for k in sorted(keys) if k not in T or set(T[k]) != {'vi', 'de'}]
    unused = [k for k in T if k not in keys]
    write(os.path.join(ROOT, 'Localizable.xcstrings'), T, keys | set(T))
    write(os.path.join(ROOT, 'AppShortcuts.xcstrings'), SHORTCUT_PHRASES, set(SHORTCUT_PHRASES))
    for k in missing:
        print('THIẾU BẢN DỊCH:', k)
    for k in unused:
        print('không dùng:', k)
    print(f'{len(keys)} khoá, thiếu {len(missing)}')
    sys.exit(1 if missing else 0)


if __name__ == '__main__':
    main()
