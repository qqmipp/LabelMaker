import React from 'react';
import { Download, X } from 'lucide-react';
import type { Language } from '../types';
import { buildHelpMarkdown } from '../i18n/translations';
import type { DictKey } from '../i18n/translations';

interface HelpModalProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  lang: Language;
  open: boolean;
  onDownloadMd: () => void;
  onClose: () => void;
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-slate-100 dark:bg-[#1e2430] border border-slate-200 dark:border-[#2e3545] font-mono-num text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const HelpModal: React.FC<HelpModalProps> = ({ t, lang, open, onDownloadMd, onClose }) => {
  if (!open) return null;
  const md = buildHelpMarkdown(lang);
  const lines = md.split('\n');

  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let tableRows: string[][] = [];

  const flushList = (key: number) => {
    if (!listItems.length) return;
    blocks.push(
      <ul key={`ul-${key}`} className="list-disc pl-5 space-y-1 my-2 text-slate-700 dark:text-slate-300">
        {listItems.map((li, i) => (
          <li key={i}>{renderInline(li)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  const flushTable = (key: number) => {
    if (!tableRows.length) return;
    const [head, ...body] = tableRows;
    blocks.push(
      <div key={`tbl-${key}`} className="overflow-x-auto my-2 rounded-md border border-slate-200 dark:border-[#262d3b]">
        <table className="w-full border-collapse text-xs">
          <thead className="bg-slate-100 dark:bg-[#191e28]">
            <tr>
              {head.map((c, i) => (
                <th key={i} className="px-2.5 py-1.5 text-left border-b border-slate-200 dark:border-[#262d3b]">
                  {renderInline(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((r, ri) => (
              <tr key={ri} className="border-b border-slate-100 dark:border-[#202633]">
                {r.map((c, ci) => (
                  <td key={ci} className="px-2.5 py-1.5 font-mono-num">
                    {renderInline(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableRows = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (line.startsWith('|')) {
      flushList(idx);
      if (/^\|[\s:-]+\|$/.test(line.replace(/\|/g, '|'))) return;
      tableRows.push(line.slice(1, -1).split('|').map((c) => c.trim()));
      return;
    }
    flushTable(idx);
    if (line.startsWith('## ')) {
      flushList(idx);
      blocks.push(
        <h3 key={`h-${idx}`} className="font-display text-xs font-semibold text-blue-600 dark:text-blue-400 mt-3 mb-1">
          {line.slice(3)}
        </h3>
      );
    } else if (line.startsWith('# ')) {
      flushList(idx);
    } else if (line.startsWith('* ') || /^\d+\.\s/.test(line)) {
      listItems.push(line.replace(/^(\*\s|\d+\.\s)/, ''));
    } else if (line.length > 0) {
      flushList(idx);
      blocks.push(
        <p key={`p-${idx}`} className="my-1.5 text-slate-700 dark:text-slate-300 leading-relaxed">
          {renderInline(line)}
        </p>
      );
    }
  });
  flushList(lines.length);
  flushTable(lines.length + 1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl max-h-[88vh] rounded-xl bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#2e3545] shadow-2xl flex flex-col overflow-hidden text-xs">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#262d3b] flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('helpTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-[#212734] text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto">{blocks}</div>
        <div className="px-4 py-3 border-t border-slate-200 dark:border-[#262d3b] bg-slate-50 dark:bg-[#191e28] flex items-center justify-between">
          <button
            type="button"
            onClick={onDownloadMd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('btnDownloadMd')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            {t('btnClose')}
          </button>
        </div>
      </div>
    </div>
  );
};
