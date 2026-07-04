import { JSONPath } from 'jsonpath-plus';
import { jsonrepair } from 'jsonrepair';
import * as YAML from 'yaml';

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export type JsonStats = {
  characters: number;
  lines: number;
  bytes: number;
  topLevelType: string;
  objects: number;
  arrays: number;
  keys: number;
  values: number;
  maxDepth: number;
};

export type JsonDiffItem = {
  path: string;
  type: 'added' | 'removed' | 'changed';
  left?: JsonValue;
  right?: JsonValue;
};

export function parseJson(input: string): JsonValue {
  return JSON.parse(input) as JsonValue;
}

export function parseJsonSafe(input: string): { ok: true; value: JsonValue } | { ok: false; message: string } {
  try {
    return { ok: true, value: parseJson(input) };
  } catch (error) {
    return { ok: false, message: normalizeJsonError(error, input) };
  }
}

export function repairJson(input: string): string {
  return jsonrepair(input);
}

export function formatJson(input: string, indent = 2, sortKeys = false): string {
  const parsed = parseJson(input);
  const value = sortKeys ? sortJsonKeys(parsed) : parsed;
  return JSON.stringify(value, null, indent);
}

export function minifyJson(input: string): string {
  return JSON.stringify(parseJson(input));
}

export function escapeJsonString(input: string): string {
  return JSON.stringify(input);
}

export function unescapeJsonString(input: string): string {
  const parsed = JSON.parse(input);
  if (typeof parsed !== 'string') {
    throw new Error('输入内容不是合法的 JSON 字符串。');
  }
  return parsed;
}

export function sortJsonKeys(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeys);
  }
  if (isPlainObject(value)) {
    return Object.keys(value)
      .sort((a, b) => a.localeCompare(b))
      .reduce<Record<string, JsonValue>>((result, key) => {
        result[key] = sortJsonKeys(value[key]);
        return result;
      }, {});
  }
  return value;
}

export function queryJsonPath(input: string, path: string): string {
  const json = parseJson(input);
  const result = JSONPath({ path, json, wrap: true }) as JsonValue[];
  return JSON.stringify(result, null, 2);
}

export function jsonToYaml(input: string): string {
  return YAML.stringify(parseJson(input));
}

export function yamlToJson(input: string, indent = 2): string {
  return JSON.stringify(YAML.parse(input) as JsonValue, null, indent);
}

export function jsonToCsv(input: string): string {
  const value = parseJson(input);
  if (!Array.isArray(value)) {
    throw new Error('JSON 转 CSV 需要顶层数据是数组。');
  }
  const rows = value as JsonValue[];
  if (rows.length === 0) return '';
  if (!rows.every(isPlainObject)) {
    throw new Error('JSON 转 CSV 需要数组中的每一项都是对象。');
  }

  const columns = Array.from(
    rows.reduce<Set<string>>((set, row) => {
      Object.keys(row as Record<string, JsonValue>).forEach((key) => set.add(key));
      return set;
    }, new Set())
  );

  const lines = [
    columns.map(escapeCsvCell).join(','),
    ...rows.map((row) =>
      columns
        .map((column) => {
          const value = (row as Record<string, JsonValue>)[column];
          return escapeCsvCell(value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value));
        })
        .join(',')
    )
  ];

  return lines.join('\n');
}

export function csvToJson(input: string, indent = 2): string {
  const rows = parseCsv(input.trim());
  if (rows.length === 0) return '[]';
  const [headers, ...body] = rows;
  const result = body
    .filter((row) => row.some((cell) => cell.trim() !== ''))
    .map((row) =>
      headers.reduce<Record<string, string>>((object, header, index) => {
        object[header] = row[index] ?? '';
        return object;
      }, {})
    );
  return JSON.stringify(result, null, indent);
}

export function jsonToTypeScript(input: string, rootName = 'Root'): string {
  const value = parseJson(input);
  const declarations: string[] = [];
  const rootType = inferType(value, toTypeName(rootName), declarations);
  const uniqueDeclarations = Array.from(new Set(declarations));
  return [...uniqueDeclarations, `export type ${toTypeName(rootName)} = ${rootType};`].join('\n\n');
}

export function diffJson(leftInput: string, rightInput: string): JsonDiffItem[] {
  const left = parseJson(leftInput);
  const right = parseJson(rightInput);
  const diffs: JsonDiffItem[] = [];
  collectDiffs(left, right, '$', diffs);
  return diffs;
}

export function formatDiffs(diffs: JsonDiffItem[]): string {
  if (diffs.length === 0) return '两个 JSON 没有差异。';
  return diffs
    .map((item) => {
      if (item.type === 'added') return `+ ${item.path}: ${stringifyInline(item.right)}`;
      if (item.type === 'removed') return `- ${item.path}: ${stringifyInline(item.left)}`;
      return `~ ${item.path}: ${stringifyInline(item.left)} => ${stringifyInline(item.right)}`;
    })
    .join('\n');
}

export function getJsonStats(input: string): JsonStats {
  const parsed = parseJson(input);
  const counters = walkStats(parsed, 1);
  return {
    characters: input.length,
    lines: input.length === 0 ? 0 : input.split(/\r\n|\r|\n/).length,
    bytes: new TextEncoder().encode(input).length,
    topLevelType: getTypeName(parsed),
    objects: counters.objects,
    arrays: counters.arrays,
    keys: counters.keys,
    values: counters.values,
    maxDepth: counters.maxDepth
  };
}

export function renderTree(value: JsonValue, label = '$', depth = 0): string {
  const prefix = '  '.repeat(depth);
  if (Array.isArray(value)) {
    const head = `${prefix}${label}: Array(${value.length})`;
    return [head, ...value.map((item, index) => renderTree(item, `[${index}]`, depth + 1))].join('\n');
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    const head = `${prefix}${label}: Object(${keys.length})`;
    return [head, ...keys.map((key) => renderTree(value[key], key, depth + 1))].join('\n');
  }
  return `${prefix}${label}: ${stringifyInline(value)}`;
}

export function getExampleJson(): string {
  return JSON.stringify(
    {
      user: {
        id: 1001,
        name: 'Yuan',
        active: true,
        roles: ['developer', 'creator']
      },
      items: [
        { id: 'A-100', name: 'starter plan', price: 99, enabled: true },
        { id: 'B-200', name: 'studio plan', price: 199, enabled: false }
      ],
      meta: {
        site: 'yuantools.com',
        updatedAt: '2026-07-04'
      }
    },
    null,
    2
  );
}

function normalizeJsonError(error: unknown, input: string): string {
  const message = error instanceof Error ? error.message : String(error);
  const positionMatch = message.match(/position\s+(\d+)/i);
  if (!positionMatch) return `JSON 解析失败：${message}`;

  const position = Number(positionMatch[1]);
  const before = input.slice(0, position);
  const line = before.split(/\r\n|\r|\n/).length;
  const lastBreak = Math.max(before.lastIndexOf('\n'), before.lastIndexOf('\r'));
  const column = position - lastBreak;
  return `JSON 解析失败：第 ${line} 行，第 ${column} 列附近。${message}`;
}

function isPlainObject(value: unknown): value is Record<string, JsonValue> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getTypeName(value: JsonValue): string {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value === 'object' ? 'object' : typeof value;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const next = input[index + 1];
    if (quoted) {
      if (char === '"' && next === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }

  row.push(cell);
  rows.push(row);
  return rows;
}

function inferType(value: JsonValue, name: string, declarations: string[]): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) {
    if (value.length === 0) return 'unknown[]';
    const itemTypes = Array.from(new Set(value.map((item) => inferType(item, `${name}Item`, declarations))));
    return `Array<${itemTypes.join(' | ')}>`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0) return 'Record<string, unknown>';
    const interfaceName = toTypeName(name);
    const fields = keys
      .map((key) => `  ${safeTypeKey(key)}: ${inferType(value[key], `${interfaceName}${toTypeName(key)}`, declarations)};`)
      .join('\n');
    declarations.push(`export interface ${interfaceName} {\n${fields}\n}`);
    return interfaceName;
  }
  if (typeof value === 'string') return 'string';
  if (typeof value === 'number') return 'number';
  return 'boolean';
}

function toTypeName(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  return cleaned || 'Root';
}

function safeTypeKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
}

function collectDiffs(left: JsonValue, right: JsonValue, path: string, diffs: JsonDiffItem[]) {
  if (Object.is(left, right)) return;

  if (Array.isArray(left) && Array.isArray(right)) {
    const length = Math.max(left.length, right.length);
    for (let index = 0; index < length; index += 1) {
      if (index >= left.length) {
        diffs.push({ path: `${path}[${index}]`, type: 'added', right: right[index] });
      } else if (index >= right.length) {
        diffs.push({ path: `${path}[${index}]`, type: 'removed', left: left[index] });
      } else {
        collectDiffs(left[index], right[index], `${path}[${index}]`, diffs);
      }
    }
    return;
  }

  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = Array.from(new Set([...Object.keys(left), ...Object.keys(right)])).sort();
    for (const key of keys) {
      const nextPath = `${path}.${key}`;
      if (!(key in left)) {
        diffs.push({ path: nextPath, type: 'added', right: right[key] });
      } else if (!(key in right)) {
        diffs.push({ path: nextPath, type: 'removed', left: left[key] });
      } else {
        collectDiffs(left[key], right[key], nextPath, diffs);
      }
    }
    return;
  }

  diffs.push({ path, type: 'changed', left, right });
}

function stringifyInline(value: JsonValue | undefined): string {
  if (value === undefined) return 'undefined';
  const text = JSON.stringify(value);
  if (text.length <= 100) return text;
  return `${text.slice(0, 97)}...`;
}

function walkStats(value: JsonValue, depth: number): Omit<JsonStats, 'characters' | 'lines' | 'bytes' | 'topLevelType'> {
  if (Array.isArray(value)) {
    return value.reduce(
      (stats, item) => mergeStats(stats, walkStats(item, depth + 1)),
      { objects: 0, arrays: 1, keys: 0, values: 1, maxDepth: depth }
    );
  }
  if (isPlainObject(value)) {
    return Object.values(value).reduce(
      (stats, item) => mergeStats(stats, walkStats(item, depth + 1)),
      { objects: 1, arrays: 0, keys: Object.keys(value).length, values: 1, maxDepth: depth }
    );
  }
  return { objects: 0, arrays: 0, keys: 0, values: 1, maxDepth: depth };
}

function mergeStats<T extends { objects: number; arrays: number; keys: number; values: number; maxDepth: number }>(
  left: T,
  right: T
): T {
  return {
    objects: left.objects + right.objects,
    arrays: left.arrays + right.arrays,
    keys: left.keys + right.keys,
    values: left.values + right.values,
    maxDepth: Math.max(left.maxDepth, right.maxDepth)
  } as T;
}
