const metadataColumns = new Set([
  'age', 'actual_age', 'chronological_age', 'sex', 'gender', 'site',
  'body_site', 'location', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7',
  'taxonomy', 'taxon_name', 'kingdom', 'phylum', 'class', 'order',
  'family', 'genus', 'species', 'description',
]);

function parseDelimited(input) {
  const text = input.replace(/^\uFEFF/, '');
  const header = text.split(/\r\n|\n|\r/).find(line => line.trim()) ?? '';
  const unquotedHeader = header.replace(/"(?:[^"]|"")*"/g, '');
  const [separator] = ['\t', ',', ';'].sort((a, b) => (
    unquotedHeader.split(b).length - unquotedHeader.split(a).length
  ));
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  function finishCell() {
    row.push(cell.trim());
    cell = '';
  }

  function finishRow() {
    finishCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  }

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && char === separator) {
      finishCell();
    } else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && text[index + 1] === '\n') index++;
      finishRow();
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error('CSV 引号未闭合。');
  finishRow();
  if (rows.length < 2) throw new Error('文件至少需要表头和一行数值。');
  return rows;
}

function isSampleFirst(headers) {
  const [first] = headers;
  if (/^(sample[_ -]?id|sample|subject|sample_name)$/i.test(first)) return true;
  if (/^(otu[_ -]?id|otu|feature[_ -]?id|feature|taxon|taxa|asv|species|id)$/i.test(first)) {
    return false;
  }
  const featureHeaders = headers.slice(1).filter(name => /^(otu|asv|s__|g__|k__|feature)/i.test(name));
  return featureHeaders.length >= Math.max(2, headers.length * 0.35);
}

function readNumber(cell) {
  if (cell == null || cell === '') return null;
  const value = Number(cell);
  return Number.isFinite(value) ? value : null;
}

function addAbundance(features, name, cell) {
  const value = readNumber(cell);
  if (value != null && value < 0) throw new Error(`不支持负丰度（${name}）。`);
  if (value > 0) features[name] = value;
}

function readAbundance(rows, filename) {
  const [header, ...data] = rows;
  const headers = header.map((name, index) => name || `Column_${index}`);
  const sampleFirst = isSampleFirst(headers);
  const columns = headers.flatMap((name, index) => (
    index > 0 && !metadataColumns.has(name.toLowerCase()) ? [{ name, index }] : []
  ));
  if (!columns.length) {
    throw new Error(sampleFirst ? '没有识别到 OTU 特征列。' : '没有识别到样本列。');
  }

  const samples = Object.create(null);
  const ages = Object.create(null);
  if (sampleFirst) {
    const ageIndex = headers.findIndex(name => /^(age|actual_age|chronological_age)$/i.test(name));
    for (const [id, ...values] of data) {
      if (!id) continue;
      const features = Object.create(null);
      for (const { name, index } of columns) addAbundance(features, name, values[index - 1]);
      if (Object.keys(features).length) {
        samples[id] = features;
        ages[id] = readNumber(values[ageIndex - 1]);
      }
    }
  } else {
    for (const { name } of columns) samples[name] = Object.create(null);
    for (const [id, ...values] of data) {
      if (!id) continue;
      for (const { name, index } of columns) addAbundance(samples[name], id, values[index - 1]);
    }
    for (const [name, features] of Object.entries(samples)) {
      if (!Object.keys(features).length) delete samples[name];
    }
  }

  const sampleNames = Object.keys(samples);
  if (!sampleNames.length) throw new Error('没有解析到有效的非零丰度数据。');
  return {
    filename,
    samples,
    sampleNames,
    ages,
    orientation: sampleFirst ? '样本 × OTU' : 'OTU × 样本',
  };
}

export async function loadAbundanceFile(file) {
  if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
    throw new Error('请选择 CSV、TSV 或 TXT 丰度表。');
  }
  if (file.size > 20 * 1024 * 1024) throw new Error('丰度表大小需在 20 MB 以内。');
  return readAbundance(parseDelimited(await file.text()), file.name);
}

export function loadExampleDataset() {
  const values = [140, 80, 55, 35, 25, 11, 9, 5, 4, 2, 16, 8, 3, 1, 1, 6, 4, 9, 2, 3, 1, 1];
  const rows = values.map((value, index) => [
    `OTU_${String(index + 1).padStart(3, '0')}`,
    String(value),
    String(Math.round(value * (0.35 + index % 6 * 0.21))),
    String(Math.round(value * (0.5 + index % 8 * 0.2))),
  ]);
  return readAbundance([['OTU', 'Sample_A', 'Sample_B', 'Sample_C'], ...rows], '演示样本_合成数据.csv');
}

export function summarizeFeatures(features) {
  const entries = Object.entries(features);
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  const topFeatures = entries.sort(([, a], [, b]) => b - a).slice(0, 6).map(([name, value]) => ({
    name,
    percent: Number.isFinite(total) && total ? value / total * 100 : 0,
  }));
  return { total, count: entries.length, topFeatures };
}
