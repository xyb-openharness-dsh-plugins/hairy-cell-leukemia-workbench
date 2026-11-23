/**
 * 小毛宝 HairyPal · 文档 markdown → 候选指标抽取（按毛细胞白血病 4 组 8 项核心指标定制；metricCode 对应 metric_defs.key）。
 *
 * 职责边界：只抄写，不判断。不输出分期/复发/严重度结论，只把原文的项目、数值、单位、日期抄成候选，等待逐条核对。
 */

const SUPERSCRIPT = { 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', 12: '¹²' };
const ENTITIES = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

function decodeEntities(text) {
  return String(text).replace(/&(?:lt|gt|amp|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity);
}

export function htmlTablesToPipes(markdown) {
  const source = String(markdown ?? '');
  if (!/<table/i.test(source)) return source;
  return source.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const lines = [];
    for (const row of rows) {
      const cells = row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
      const out = [];
      for (const cell of cells) {
        const openTag = (cell.match(/^<t[dh][^>]*>/i) || [''])[0];
        const span = Number((openTag.match(/colspan\s*=\s*["']?(\d+)/i) || [])[1] || 1);
        const text = cell
          .replace(/^<t[dh][^>]*>/i, '')
          .replace(/<\/t[dh]>$/i, '')
          .replace(/<[^>]+>/g, '')
          .replace(/\|/g, '/')
          .replace(/\s+/g, ' ')
          .trim();
        out.push(decodeEntities(text), ...Array(Math.max(0, span - 1)).fill(''));
      }
      if (out.length) lines.push(`| ${out.join(' | ')} |`);
    }
    if (!lines.length) return '';
    const columns = lines[0].split('|').length - 2;
    const separator = `| ${Array.from({ length: columns }, () => '---').join(' | ')} |`;
    return `\n${lines[0]}\n${separator}\n${lines.slice(1).join('\n')}\n`;
  });
}

/** 毛细胞白血病 4 组 8 项核心监测指标别名表（与 metric_defs.key 对齐） */
export const METRIC_ALIASES = [
  // 排除项
  [/(?:糖化血红蛋白|HbA1c|平均红细胞|MCH|MCHC|肌酐清除率|尿肌酐|eGFR)/iu, null],
  [/(?:丙氨酸氨基转移酶|ALT|门冬氨酸氨基转移酶|AST)/iu, null],

  // 8项核心指标
  [/(?:中性粒细胞绝对值|中性粒细胞绝对计数|中性粒计数|\bANC\b|ANC_10E9_L)/iu, 'ANC_10E9_L'],
  [/(?:血小板计数|血小板总数|\bPLT\b|PLT_10E9_L)/iu, 'PLT_10E9_L'],
  [/(?:血红蛋白浓度|血红蛋白|\bHGB\b|\bHb\b|HGB_G_L)/iu, 'HGB_G_L'],
  [/(?:单核细胞绝对值|单核细胞绝对计数|单核细胞|\bMONO\b|MONO_10E9_L)/iu, 'MONO_10E9_L'],
  [/(?:脾脏肋下触及|脾肿大|肋下触及脾|脾厚度|脾脏长径|SPLEEN_CM)/iu, 'SPLEEN_CM'],
  [/(?:BRAF\s*V600E|BRAF突变丰度|V600E等位基因|BRAF_V600E_PCT)/iu, 'BRAF_V600E_PCT'],
  [/(?:疲劳乏力评分|疲劳评分|乏力严重度|FATIGUE_SCORE)/iu, 'FATIGUE_SCORE'],
  [/(?:发热感染天数|月感染发热天数|发热天数|FEVER_INFECTION_DAYS)/iu, 'FEVER_INFECTION_DAYS'],
];

export function normalizeAliases(raw) {
  const clean = String(raw || '').trim();
  for (const [re, code] of METRIC_ALIASES) {
    if (re.test(clean)) return code;
  }
  return null;
}

export function extractObservationCandidates(text, dateHint = null) {
  const cleanText = htmlTablesToPipes(text);
  const lines = cleanText.split('\n');
  const candidates = [];
  const dateRegex = /\b(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?)\b/;

  let currentDate = dateHint;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const dateMatch = line.match(dateRegex);
    if (dateMatch) {
      currentDate = dateMatch[1].replace(/年|月/g, '-').replace(/日/g, '');
    }

    if (line.includes('|')) {
      const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const namePart = parts[0];
        const valPart = parts[1];
        const code = normalizeAliases(namePart);
        if (code) {
          const numMatch = valPart.match(/[-+]?[0-9]*\.?[0-9]+/);
          if (numMatch) {
            candidates.push({
              confidence: 0.9,
              sourceLocator: `line:${i + 1}`,
              payload: {
                metricCode: code,
                matchedName: namePart,
                value: parseFloat(numMatch[0]),
                valueText: valPart,
                sampleDate: currentDate || new Date().toISOString().slice(0, 10),
              },
            });
          }
        }
      }
    } else {
      for (const [re, code] of METRIC_ALIASES) {
        if (!code) continue;
        if (re.test(line)) {
          const numMatch = line.match(/[-+]?[0-9]*\.?[0-9]+/);
          if (numMatch) {
            candidates.push({
              confidence: 0.8,
              sourceLocator: `line:${i + 1}`,
              payload: {
                metricCode: code,
                matchedName: line.slice(0, 30),
                value: parseFloat(numMatch[0]),
                valueText: numMatch[0],
                sampleDate: currentDate || new Date().toISOString().slice(0, 10),
              },
            });
            break;
          }
        }
      }
    }
  }

  return candidates;
}
