import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js';
import { render } from 'solid-js/web';
import { loadAbundanceFile, loadExampleDataset, summarizeFeatures } from './dataset.js';
import { predictAge } from './prediction.js';
import './styles.css';

const views = [
  { key: 'dashboard', label: '预测工作台', icon: 'grid' },
  { key: 'history', label: '本次记录', icon: 'history' },
  { key: 'guide', label: '使用说明', icon: 'book' },
];

const iconPaths = {
  logo: 'M12 2c-5 3-8 6-8 11a8 8 0 0 0 16 0c0-5-3-8-8-11ZM8 15c2-4 5-6 9-7M9 10l4 4',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v6l4 2',
  book: 'M4 19.5V5a2 2 0 0 1 2-2h14v17H6a2 2 0 0 0 0 4M8 8h8m-8 4h8',
  upload: 'M12 16V4m0 0L8 8m4-4 4 4M4 16v4h16v-4',
  samples: 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-2a4 4 0 0 0-3-3.87M16 2.13a4 4 0 0 1 0 7.75',
  features: 'M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm10 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM7 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm10 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10 7h4m-7 3v4m10-4v4',
  shield: 'M12 3 4 7v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V7l-8-4Zm-3 9 2 2 4-4',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z',
  warning: 'M12 2 2 21h20L12 2ZM12 9v5m0 3v2',
  check: 'm5 12 5 5L20 7',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 3v6l4 3',
};

const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format;
const emptyFeatures = Object.freeze({});

function Icon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d={iconPaths[props.name]} />
    </svg>
  );
}

function Statistic(props) {
  return (
    <div class="stat">
      <div>
        <label>{props.label}</label>
        <strong class={props.valueClass}>{props.value}</strong>
        <small>{props.detail}</small>
      </div>
      <div class="stat-icon"><Icon name={props.icon} /></div>
    </div>
  );
}

function DataPreview(props) {
  return (
    <div class="preview visible">
      <div class="hr" />
      <div class="subhead">
        <h4>数据预览</h4>
        <span class="micro">{props.dataset.orientation}</span>
      </div>
      <div class="field-row">
        <label>
          <span class="form-label">分析样本</span>
          <select class="control" value={props.selected} onChange={event => props.onSelect(event.currentTarget.value)}>
            <For each={props.dataset.sampleNames}>{name => <option value={name}>{name}</option>}</For>
          </select>
        </label>
        <label>
          <span class="form-label">实际年龄（可选）</span>
          <input
            class="control"
            type="number"
            min="0"
            max="120"
            step="any"
            placeholder="例如 32"
            value={props.age}
            onInput={event => props.onAge(event.currentTarget.value, event.currentTarget.validity.badInput)}
          />
        </label>
      </div>
      <div class="subhead features-heading">
        <h4>丰度最高的特征</h4>
        <span class="micro">{format(props.summary.count)} 个非零特征</span>
      </div>
      <div class="table-wrap">
        <table class="mini-table">
          <thead><tr><th>OTU / 物种</th><th>相对丰度</th></tr></thead>
          <tbody>
            <For each={props.summary.topFeatures}>{feature => (
              <tr>
                <td title={feature.name}>{feature.name.length > 38 ? `${feature.name.slice(0, 38)}…` : feature.name}</td>
                <td>
                  <span class="bar-inline" aria-hidden="true"><i style={{ width: `${Math.max(2, feature.percent)}%` }} /></span>
                  {format(feature.percent)}%
                </td>
              </tr>
            )}</For>
          </tbody>
        </table>
      </div>
      <p class="mini-caption">总丰度 {format(props.summary.total)} · 最多显示前 6 个特征</p>
    </div>
  );
}

function Report(props) {
  const result = () => props.result;
  const gap = () => result().predicted_age - result().actual_age;
  return (
    <div class="result-body">
      <div class="result-layout">
        <div class="age-circle" style={{ '--pct': `${result().predicted_age * 0.9}%` }}>
          <div class="age-center">
            <label>模拟预测年龄</label>
            <strong>{result().predicted_age.toFixed(1)}<small> 岁</small></strong>
            <em>DEMO · SIMULATED</em>
          </div>
        </div>
        <div class="result-text">
          <span class="tag demo">模拟预测</span>
          <h3>示意分析已完成</h3>
          <p>样本 {result().sample_id}。实际年龄仅用于展示对照。</p>
          <div class="metrics">
            <div class="metric"><span>实际年龄</span><strong>{result().actual_age === null ? '未提供' : `${result().actual_age} 岁`}</strong></div>
            <div class="metric"><span>年龄差（模拟 − 实际）</span><strong>{result().actual_age === null ? '—' : `${gap() >= 0 ? '+' : ''}${gap().toFixed(1)} 岁`}</strong></div>
            <div class="metric"><span>输入特征</span><strong>{format(result().matched_features)}</strong></div>
            <div class="metric"><span>输出引擎</span><strong class="engine-value">{result().model_name}</strong></div>
          </div>
        </div>
      </div>
      <div class="hr" />
      <div class="subhead">
        <h4>所选样本 · 主要丰度特征</h4>
        <span class="micro">按相对丰度排序</span>
      </div>
      <div class="feature-bars">
        <For each={props.features}>{feature => (
          <div class="feature">
            <div class="feature-line"><span title={feature.name}>{feature.name}</span><b>{format(feature.percent)}%</b></div>
            <div class="track" aria-hidden="true"><i style={{ width: `${Math.max(1, feature.percent)}%` }} /></div>
          </div>
        )}</For>
      </div>
      <div class="result-caution">这是模拟数据生成的示意值，仅用于体验流程，不可作为真实预测或科研结论。</div>
      <div class="result-actions">
        <button class="btn btn-white" onClick={props.onExport}>导出结果 JSON</button>
        <button class="btn btn-white" onClick={() => window.print()}>打印报告</button>
        <button class="btn btn-white" onClick={props.onReset}>重新分析</button>
      </div>
    </div>
  );
}

function UsageGuide() {
  return (
    <>
      <h1 class="view-title">使用说明</h1>
      <p class="view-lead">可用合成样本体验，也可以在浏览器内导入自己的丰度表。</p>
      <div class="details-grid guide-grid">
        <article class="card help-card">
          <h3>分析流程</h3>
          <ol>
            <li>载入示例数据，或选择 CSV、TSV、TXT 文件。</li>
            <li>选择样本。可填实际年龄，用于结果对照。</li>
            <li>生成模拟预测。在报告中下载 JSON 或打印。</li>
          </ol>
        </article>
        <article class="card help-card">
          <h3>丰度表格式</h3>
          <p>支持 OTU × 样本或样本 × OTU 矩阵。首列建议使用 OTU ID 或 Sample ID，丰度填非负数字。</p>
          <pre class="code">{'OTU,Sample_A,Sample_B\nOTU_001,120,35\nOTU_002,50,72\nOTU_003,8,17'}</pre>
        </article>
      </div>
    </>
  );
}

function App() {
  const [view, setView] = createSignal('dashboard');
  const [dataset, setDataset] = createSignal(null);
  const [selected, setSelected] = createSignal('');
  const [age, setAge] = createSignal('');
  const [badAge, setBadAge] = createSignal(false);
  const [result, setResult] = createSignal(null);
  const [history, setHistory] = createSignal([]);
  const [dragging, setDragging] = createSignal(false);
  const [toast, setToast] = createSignal(null);
  const features = createMemo(() => dataset()?.samples[selected()] ?? emptyFeatures);
  const summary = createMemo(() => summarizeFeatures(features()));
  let fileInput;
  let workspace;
  let report;
  let toastTimer;
  let importVersion = 0;

  onCleanup(() => clearTimeout(toastTimer));

  function notify(message, error = false) {
    clearTimeout(toastTimer);
    setToast({ message, error });
    toastTimer = setTimeout(() => setToast(null), 4000);
  }

  function switchView(key) {
    setView(key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function selectSample(name) {
    setSelected(name);
    const inputAge = dataset().ages[name];
    setAge(inputAge == null ? '' : String(inputAge));
    setBadAge(false);
    setResult(null);
  }

  function useDataset(data) {
    setDataset(data);
    selectSample(data.sampleNames[0]);
    notify(`已读取 ${data.sampleNames.length} 个样本`);
  }

  async function importFile(file) {
    if (!file) return;
    const version = ++importVersion;
    try {
      const data = await loadAbundanceFile(file);
      if (version === importVersion) useDataset(data);
    } catch (error) {
      if (version === importVersion) notify(`导入失败：${error.message}`, true);
    }
  }

  function showExample() {
    importVersion++;
    useDataset(loadExampleDataset());
    workspace.scrollIntoView({ behavior: 'smooth' });
  }

  function runPrediction() {
    if (!dataset()) return notify('请先上传丰度数据或载入示例数据。', true);
    const actualAge = age() === '' ? null : Number(age());
    if (badAge() || (actualAge !== null && (!Number.isFinite(actualAge) || actualAge < 0 || actualAge > 120))) {
      return notify('实际年龄需介于 0–120 岁。', true);
    }

    try {
      const prediction = {
        ...predictAge(features()),
        sample_id: selected(),
        actual_age: actualAge,
        feature_count: summary().count,
        timestamp: new Date().toISOString(),
        input_file: dataset().filename,
        notice: '模拟预测，仅用于演示。',
      };
      setResult(prediction);
      setHistory(records => [prediction, ...records].slice(0, 40));
      notify('模拟预测已生成');
      report.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      notify(`无法生成结果：${error.message}`, true);
    }
  }

  function exportResult() {
    const output = new Blob([JSON.stringify(result(), null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(output);
    const link = document.createElement('a');
    const sampleId = result().sample_id.replace(/[^\w-]/g, '_');
    link.href = url;
    link.download = `skinage_${sampleId}_${Date.now()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify('结果文件已导出');
  }

  return (
    <div class="app">
      <aside class="sidebar">
        <div class="logo">
          <div class="logomark"><Icon name="logo" /></div>
          <div><strong>SkinAge <span>Lab.</span></strong><small>MICROBIOME CLOCK</small></div>
        </div>
        <nav class="navigation" aria-label="应用导航">
          <For each={views}>{item => (
            <button
              class="nav-item"
              classList={{ active: view() === item.key }}
              aria-current={view() === item.key ? 'page' : undefined}
              onClick={() => switchView(item.key)}
            ><Icon name={item.icon} />{item.label}</button>
          )}</For>
        </nav>
        <div class="sidebar-spacer" />
        <div class="side-bottom"><strong>丰度数据保留在本机</strong><p>文件解析与模拟预测都在浏览器内完成。</p></div>
      </aside>
      <main class="main">
        <div class="topbar">
          <div class="crumb"><span>个人实验室</span><span aria-hidden="true">›</span><b>{views.find(item => item.key === view()).label}</b></div>
          <span class="pill"><i class="dot" aria-hidden="true" />模拟预测 · 本地运行</span>
        </div>
        <div hidden={view() !== 'dashboard'}>
          <section class="hero">
            <div class="hero-body">
              <div class="kicker">模拟预测演示</div>
              <h1>探索肌肤的微生物年龄</h1>
              <p>导入皮肤微生物 OTU / 物种丰度表，或载入合成样本，体验从选择样本到导出年龄报告的流程。</p>
              <div class="hero-actions">
                <button class="btn btn-primary" onClick={() => fileInput.click()}>上传丰度数据 <Icon name="upload" /></button>
                <button class="btn btn-soft" onClick={showExample}>载入示例数据</button>
              </div>
            </div>
            <div class="hero-art" aria-hidden="true"><div class="orbit"><div class="inner"><em>DNA</em><span>AGE SIGNAL</span></div></div></div>
          </section>
          <section class="stats" aria-label="数据概览">
            <Statistic label="当前样本" detail="已导入数据" value={dataset() ? format(dataset().sampleNames.length) : '—'} icon="samples" />
            <Statistic label="已识别 OTU / 特征" detail="所选样本中的非零特征" value={dataset() ? format(summary().count) : '—'} icon="features" />
            <Statistic label="预测引擎" detail="由演示算法生成" value="模拟预测" valueClass="stat-engine" icon="shield" />
          </section>
          <div class="section-heading"><h2>开始一次年龄分析</h2></div>
          <div class="workspace" ref={workspace}>
            <article class="card">
              <div class="card-head"><div><h3>导入微生物丰度数据</h3><p>支持 OTU × 样本和样本 × OTU 两种格式。</p></div></div>
              <div class="card-body">
                <div
                  class="drop"
                  classList={{ over: dragging() }}
                  role="button"
                  tabindex="0"
                  aria-label="选择丰度文件"
                  onClick={() => fileInput.click()}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      fileInput.click();
                    }
                  }}
                  onDragOver={event => { event.preventDefault(); setDragging(true); }}
                  onDragLeave={event => {
                    if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
                  }}
                  onDrop={event => {
                    event.preventDefault();
                    setDragging(false);
                    void importFile(event.dataTransfer.files[0]);
                  }}
                >
                  <div class="upload-icon"><Icon name="upload" /></div>
                  <strong>拖拽数据文件到这里</strong>
                  <p>或点击选择文件，在浏览器内解析</p>
                  <span class="btn btn-white">选择 CSV / TSV / TXT 文件</span>
                  <div class="file-note">单文件上限 20 MB</div>
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".csv,.tsv,.txt,text/plain,text/csv"
                  hidden
                  onChange={event => {
                    const file = event.currentTarget.files[0];
                    event.currentTarget.value = '';
                    void importFile(file);
                  }}
                />
                <Show when={dataset()}>
                  <div class="file-line"><Icon name="file" /><span>{dataset().filename}</span><span class="tag">已读取</span></div>
                  <DataPreview
                    dataset={dataset()}
                    selected={selected()}
                    age={age()}
                    summary={summary()}
                    onSelect={selectSample}
                    onAge={(value, invalid) => { setAge(value); setBadAge(invalid); setResult(null); }}
                  />
                </Show>
              </div>
            </article>
            <article class="card">
              <div class="card-head"><div><h3>生成模拟预测</h3><p>每次分析对应一个样本。</p></div></div>
              <div class="card-body">
                <div class="mode-icon" aria-hidden="true">✦</div>
                <div class="mode-title">选择样本，查看示意年龄</div>
                <div class="note"><Icon name="warning" /><span>演示算法生成的数值仅用于体验流程，不适用于科研或医疗判断。</span></div>
                <button class="btn btn-primary btn-large" onClick={runPrediction}>生成模拟结果 <Icon name="check" /></button>
                <p class="mini-caption">
                  {dataset() ? `当前选择 ${selected()} · ${format(summary().count)} 个非零特征` : '先上传丰度表，或点击「载入示例数据」。'}
                </p>
              </div>
            </article>
          </div>
          <section class="result-area card" ref={report}>
            <div class="card-head"><div><h3>年龄预测报告</h3><p>查看模拟输出与所选样本的丰度分布。</p></div></div>
            <Show when={result()} fallback={<div class="result-empty"><Icon name="clock" /><strong>分析结果会显示在这里</strong><p>选择一个样本并生成模拟结果。</p></div>}>
              <Report
                result={result()}
                features={summary().topFeatures}
                onExport={exportResult}
                onReset={() => { setResult(null); workspace.scrollIntoView({ behavior: 'smooth' }); }}
              />
            </Show>
          </section>
        </div>
        <Show when={view() === 'history'}>
          <section>
            <h1 class="view-title">本次分析记录</h1>
            <p class="view-lead">记录保存在当前页面内存，刷新后清空。</p>
            <article class="card"><div class="card-body">
              <div class="split">
                <strong>预测历史 <span class="micro">{history().length} 条</span></strong>
                <Show when={history().length}><button class="danger-link" onClick={() => setHistory([])}>清除记录</button></Show>
              </div>
              <For each={history()} fallback={<div class="none"><b>还没有预测记录</b>完成一次分析后会显示在这里。</div>}>
                {item => (
                  <div class="history-row">
                    <div><b>{item.sample_id}</b><small>模拟预测 · {new Date(item.timestamp).toLocaleString('zh-CN')}</small></div>
                    <span class="history-age">{item.predicted_age.toFixed(1)} 岁</span>
                  </div>
                )}
              </For>
            </div></article>
          </section>
        </Show>
        <Show when={view() === 'guide'}><section><UsageGuide /></section></Show>
        <div class="footer">SkinAge Lab · 模拟演示</div>
      </main>
      <div class="toast" classList={{ show: !!toast(), err: !!toast()?.error }} role="status" aria-live="polite">{toast()?.message}</div>
    </div>
  );
}

render(() => <App />, document.getElementById('root'));
