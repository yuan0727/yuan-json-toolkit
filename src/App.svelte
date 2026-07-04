<script lang="ts">
  import {
    Braces,
    CheckCircle2,
    Clipboard,
    Copy,
    Download,
    FileText,
    Moon,
    Sun,
    Trash2,
    Upload,
    Wand2
  } from 'lucide-svelte';
  import {
    csvToJson,
    diffJson,
    escapeJsonString,
    formatDiffs,
    formatJson,
    getExampleJson,
    getJsonStats,
    jsonToCsv,
    jsonToTypeScript,
    jsonToYaml,
    minifyJson,
    parseJson,
    parseJsonSafe,
    queryJsonPath,
    renderTree,
    repairJson,
    sortJsonKeys,
    unescapeJsonString,
    yamlToJson
  } from './lib/core/jsonTools';

  type Mode =
    | 'format'
    | 'minify'
    | 'repair'
    | 'validate'
    | 'tree'
    | 'query'
    | 'escape'
    | 'unescape'
    | 'jsonToCsv'
    | 'csvToJson'
    | 'jsonToYaml'
    | 'yamlToJson'
    | 'typescript'
    | 'diff'
    | 'stats';

  const modes: Array<{ id: Mode; label: string; hint: string }> = [
    { id: 'format', label: '格式化', hint: '缩进 / 排序' },
    { id: 'minify', label: '压缩', hint: '单行 JSON' },
    { id: 'repair', label: '修复', hint: '常见错误' },
    { id: 'validate', label: '校验', hint: '错误定位' },
    { id: 'tree', label: '树视图', hint: '结构浏览' },
    { id: 'query', label: '路径查询', hint: 'JSONPath' },
    { id: 'escape', label: '转义', hint: '字符串' },
    { id: 'unescape', label: '反转义', hint: '还原字符串' },
    { id: 'jsonToCsv', label: '转 CSV', hint: '数组对象' },
    { id: 'csvToJson', label: 'CSV 转 JSON', hint: '表格数据' },
    { id: 'jsonToYaml', label: '转 YAML', hint: '配置文件' },
    { id: 'yamlToJson', label: 'YAML 转 JSON', hint: '配置文件' },
    { id: 'typescript', label: '生成 TS', hint: 'interface' },
    { id: 'diff', label: '对比', hint: '差异列表' },
    { id: 'stats', label: '统计', hint: '结构指标' }
  ];

  let mode: Mode = 'format';
  let input = getExampleJson();
  let secondaryInput = '{\n  "user": {\n    "id": 1001,\n    "name": "Yuan Tools"\n  },\n  "items": []\n}';
  let output = '';
  let status: 'idle' | 'success' | 'error' = 'idle';
  let message = '选择一个处理模式，然后点击运行。';
  let queryPath = '$.items[*].name';
  let indent = 2;
  let shouldSortKeys = false;
  let rootTypeName = 'Root';
  let elapsed = 0;
  let darkMode = false;
  let fileInput: HTMLInputElement;

  $: activeMode = modes.find((item) => item.id === mode) ?? modes[0];
  $: statsText = buildStatsText();
  $: document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';

  function runMode() {
    const started = performance.now();
    status = 'idle';
    message = '正在处理...';

    try {
      switch (mode) {
        case 'format':
          output = formatJson(input, indent, shouldSortKeys);
          break;
        case 'minify':
          output = minifyJson(input);
          break;
        case 'repair':
          output = repairJson(input);
          break;
        case 'validate': {
          const result = parseJsonSafe(input);
          if (!result.ok) throw new Error(result.message);
          output = 'JSON 合法，可以继续处理。';
          break;
        }
        case 'tree':
          output = renderTree(parseJson(input));
          break;
        case 'query':
          output = queryJsonPath(input, queryPath);
          break;
        case 'escape':
          output = escapeJsonString(input);
          break;
        case 'unescape':
          output = unescapeJsonString(input);
          break;
        case 'jsonToCsv':
          output = jsonToCsv(input);
          break;
        case 'csvToJson':
          output = csvToJson(input, indent);
          break;
        case 'jsonToYaml':
          output = jsonToYaml(input);
          break;
        case 'yamlToJson':
          output = yamlToJson(input, indent);
          break;
        case 'typescript':
          output = jsonToTypeScript(input, rootTypeName);
          break;
        case 'diff':
          output = formatDiffs(diffJson(input, secondaryInput));
          break;
        case 'stats':
          output = JSON.stringify(getJsonStats(input), null, 2);
          break;
      }
      elapsed = Math.round(performance.now() - started);
      status = 'success';
      message = `处理完成，用时 ${elapsed} ms。`;
    } catch (error) {
      elapsed = Math.round(performance.now() - started);
      status = 'error';
      output = '';
      message = error instanceof Error ? error.message : String(error);
    }
  }

  async function copyOutput() {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    message = '结果已复制到剪贴板。';
    status = 'success';
  }

  function downloadOutput() {
    if (!output) return;
    const extension = getOutputExtension();
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `json-toolkit-result.${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
    message = `已交给浏览器下载 json-toolkit-result.${extension}。`;
    status = 'success';
  }

  function getOutputExtension() {
    if (mode === 'jsonToCsv') return 'csv';
    if (mode === 'jsonToYaml') return 'yaml';
    if (mode === 'typescript') return 'ts';
    if (mode === 'tree' || mode === 'diff' || mode === 'validate') return 'txt';
    return 'json';
  }

  function clearAll() {
    input = '';
    secondaryInput = '';
    output = '';
    status = 'idle';
    message = '已清空。';
  }

  function loadExample() {
    input = mode === 'csvToJson' ? 'name,age,city\nYuan,28,Shanghai\nJSON 工具箱,1,Online' : getExampleJson();
    secondaryInput = '{\n  "user": {\n    "id": 1001,\n    "name": "Yuan Tools"\n  },\n  "items": []\n}';
    output = '';
    message = '已载入示例数据。';
    status = 'idle';
  }

  async function handleFileChange(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;
    input = await file.text();
    output = '';
    message = `已读取 ${file.name}。`;
    status = 'idle';
    target.value = '';
  }

  function buildStatsText() {
    const result = parseJsonSafe(input);
    if (!result.ok) {
      return '等待合法 JSON';
    }
    const stats = getJsonStats(input);
    return `${stats.topLevelType} · ${stats.lines} 行 · ${stats.objects} 对象 · ${stats.arrays} 数组 · 深度 ${stats.maxDepth}`;
  }
</script>

<main class="app-shell">
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark"><Braces size={24} /></div>
      <div>
        <h1>JSON 工具箱</h1>
        <p>本地处理格式化、修复、查询、转换、对比和类型生成</p>
      </div>
    </div>

    <div class="top-actions">
      <button class="icon-button" type="button" title="导入文件" aria-label="导入文件" on:click={() => fileInput.click()}>
        <Upload size={18} />
      </button>
      <input bind:this={fileInput} class="hidden-input" type="file" accept=".json,.txt,.csv,.yaml,.yml" on:change={handleFileChange} />
      <button class="icon-button" type="button" title="示例数据" aria-label="示例数据" on:click={loadExample}>
        <FileText size={18} />
      </button>
      <button class="icon-button" type="button" title="清空" aria-label="清空" on:click={clearAll}>
        <Trash2 size={18} />
      </button>
      <button class="icon-button" type="button" title="切换主题" aria-label="切换主题" on:click={() => (darkMode = !darkMode)}>
        {#if darkMode}
          <Sun size={18} />
        {:else}
          <Moon size={18} />
        {/if}
      </button>
    </div>
  </header>

  <section class="mode-strip" aria-label="JSON 处理模式">
    {#each modes as item}
      <button class:active={mode === item.id} type="button" on:click={() => (mode = item.id)}>
        <span>{item.label}</span>
        <small>{item.hint}</small>
      </button>
    {/each}
  </section>

  <section class="workspace">
    <div class="panel input-panel">
      <div class="panel-head">
        <div>
          <strong>{mode === 'csvToJson' ? '输入 CSV / 表格文本' : mode === 'yamlToJson' ? '输入 YAML' : '输入 JSON'}</strong>
          <span>{statsText}</span>
        </div>
        <button class="soft-button" type="button" on:click={() => (input = formatJson(input, indent, shouldSortKeys))}>
          <Wand2 size={15} />
          整理
        </button>
      </div>
      <textarea bind:value={input} spellcheck="false" placeholder="粘贴 JSON、CSV 或 YAML 内容"></textarea>
    </div>

    <div class="panel result-panel">
      <div class="panel-head">
        <div>
          <strong>{activeMode.label}</strong>
          <span>{message}</span>
        </div>
        <div class="result-actions">
          <button class="soft-button" type="button" disabled={!output} on:click={copyOutput}>
            <Copy size={15} />
            复制
          </button>
          <button class="soft-button" type="button" disabled={!output} on:click={downloadOutput}>
            <Download size={15} />
            下载
          </button>
        </div>
      </div>

      {#if mode === 'diff'}
        <textarea class="secondary-input" bind:value={secondaryInput} spellcheck="false" placeholder="粘贴右侧 JSON 用于对比"></textarea>
      {/if}

      <div class="control-row">
        {#if mode === 'format' || mode === 'csvToJson' || mode === 'yamlToJson'}
          <label>
            缩进
            <select bind:value={indent}>
              <option value={2}>2</option>
              <option value={4}>4</option>
            </select>
          </label>
        {/if}
        {#if mode === 'format'}
          <label class="check-label">
            <input type="checkbox" bind:checked={shouldSortKeys} />
            Key 排序
          </label>
        {/if}
        {#if mode === 'query'}
          <label class="wide-label">
            JSONPath
            <input bind:value={queryPath} placeholder="$.items[*].name" />
          </label>
        {/if}
        {#if mode === 'typescript'}
          <label class="wide-label">
            根类型名
            <input bind:value={rootTypeName} placeholder="Root" />
          </label>
        {/if}
      </div>

      <button class="run-button" type="button" on:click={runMode}>
        <CheckCircle2 size={18} />
        运行当前处理
      </button>

      <pre class:error={status === 'error'} class:empty={!output}>{output || (status === 'error' ? message : '结果会显示在这里')}</pre>
    </div>
  </section>

  <footer class="statusbar">
    <span class:success={status === 'success'} class:error={status === 'error'}>
      {status === 'success' ? '完成' : status === 'error' ? '错误' : '就绪'}
    </span>
    <span>{activeMode.hint}</span>
    <span>{elapsed ? `${elapsed} ms` : '本地处理，不上传数据'}</span>
    <button type="button" on:click={copyOutput} disabled={!output}>
      <Clipboard size={14} />
      复制结果
    </button>
  </footer>
</main>
