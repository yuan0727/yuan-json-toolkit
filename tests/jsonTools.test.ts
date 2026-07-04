import { describe, expect, it } from 'vitest';
import {
  csvToJson,
  diffJson,
  formatJson,
  getJsonStats,
  jsonToCsv,
  jsonToTypeScript,
  jsonToYaml,
  minifyJson,
  parseJsonSafe,
  queryJsonPath,
  repairJson,
  yamlToJson
} from '../src/lib/core/jsonTools';

describe('jsonTools', () => {
  it('formats and minifies JSON', () => {
    const input = '{"b":2,"a":1}';

    expect(formatJson(input, 2, true)).toBe('{\n  "a": 1,\n  "b": 2\n}');
    expect(minifyJson(formatJson(input))).toBe(input);
  });

  it('validates and repairs common JSON mistakes', () => {
    expect(parseJsonSafe('{"ok":true}').ok).toBe(true);
    expect(parseJsonSafe('{ok:true,}').ok).toBe(false);
    expect(repairJson("{ok:'yes',}")).toBe('{"ok":"yes"}');
  });

  it('queries JSONPath', () => {
    const result = queryJsonPath('{"items":[{"name":"A"},{"name":"B"}]}', '$.items[*].name');

    expect(result).toContain('"A"');
    expect(result).toContain('"B"');
  });

  it('converts JSON and CSV', () => {
    const csv = jsonToCsv('[{"name":"Yuan","age":28},{"name":"Tool","age":1}]');
    expect(csv).toBe('name,age\nYuan,28\nTool,1');

    const json = csvToJson('name,age\nYuan,28', 2);
    expect(json).toContain('"name": "Yuan"');
  });

  it('converts YAML and JSON', () => {
    const yaml = jsonToYaml('{"name":"Yuan","items":[1,2]}');
    expect(yaml).toContain('name: Yuan');

    const json = yamlToJson('name: Yuan\nactive: true', 2);
    expect(json).toContain('"active": true');
  });

  it('generates TypeScript types', () => {
    const code = jsonToTypeScript('{"user":{"name":"Yuan"},"active":true}', 'Payload');

    expect(code).toContain('export interface Payload');
    expect(code).toContain('active: boolean;');
  });

  it('diffs JSON structures and returns stats', () => {
    const diffs = diffJson('{"a":1,"b":2}', '{"a":1,"b":3,"c":4}');
    expect(diffs).toHaveLength(2);

    const stats = getJsonStats('{"a":[1,2],"b":{"c":true}}');
    expect(stats.objects).toBe(2);
    expect(stats.arrays).toBe(1);
    expect(stats.maxDepth).toBeGreaterThanOrEqual(3);
  });
});
