import React, { useRef } from 'react';
import { FileSpreadsheet, Layers, Trash2 } from 'lucide-react';
import type { BatchDataState } from '../types';
import type { DictKey } from '../i18n/translations';

interface BatchDataPanelProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  batch: BatchDataState;
  linkBatch: boolean;
  addSpacers: boolean;
  onChangeLinkBatch: (val: boolean) => void;
  onChangeAddSpacers: (val: boolean) => void;
  onPasteTextChange: (text: string) => void;
  onDirectionChange: (dir: 'rows' | 'cols') => void;
  onDelimiterChange: (delim: BatchDataState['delimiter']) => void;
  onHasHeaderChange: (hasHeader: boolean) => void;
  onToggleRowChecked: (rowIdx: number) => void;
  onSelectPreviewRow: (rowIdx: number) => void;
  onChooseDataFile: (file: File) => void;
  onClearData: () => void;
  onInsertVariableChip: (header: string) => void;
  onAutoMapColumns: () => void;
  onBatchAddRows: () => void;
  hasMappedPlaceholders: boolean;
}

export const BatchDataPanel: React.FC<BatchDataPanelProps> = ({
  t,
  batch,
  linkBatch,
  addSpacers,
  onChangeLinkBatch,
  onChangeAddSpacers,
  onPasteTextChange,
  onDirectionChange,
  onDelimiterChange,
  onHasHeaderChange,
  onToggleRowChecked,
  onSelectPreviewRow,
  onChooseDataFile,
  onClearData,
  onInsertVariableChip,
  onAutoMapColumns,
  onBatchAddRows,
  hasMappedPlaceholders,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const checkedSet = new Set(batch.checkedRows);

  return (
    <div className="bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#262d3b] rounded-lg p-3 flex flex-col gap-2.5 text-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
            {t('dataSourceTitle')}
          </h2>
          {batch.statusMessage && (
            <span
              className={`font-mono-num text-[11px] ${
                batch.statusIsError ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {batch.statusMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-2.5 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            {t('btnChooseFile')}
          </button>
          {batch.records.length > 0 && (
            <button
              type="button"
              onClick={onClearData}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t('btnClearData')}</span>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.csv,.tsv,.txt"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onChooseDataFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      <textarea
        id="importPasteArea"
        value={batch.rawText}
        onChange={(e) => onPasteTextChange(e.target.value)}
        placeholder={t('pastePlaceholder')}
        rows={2}
        className="studio-input w-full px-2.5 py-1.5 font-mono-num text-xs resize-y"
      />

      {/* Parse Controls */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <label className="inline-flex items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400">{t('parseDirLabel')}</span>
          <select
            value={batch.direction}
            onChange={(e) => onDirectionChange(e.target.value as 'rows' | 'cols')}
            className="studio-input px-1.5 py-0.5"
          >
            <option value="rows">{t('dirRows')}</option>
            <option value="cols">{t('dirCols')}</option>
          </select>
        </label>

        <label className="inline-flex items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400">{t('delimLabel')}</span>
          <select
            value={batch.delimiter}
            onChange={(e) => onDelimiterChange(e.target.value as BatchDataState['delimiter'])}
            className="studio-input px-1.5 py-0.5"
          >
            <option value="auto">Auto</option>
            <option value="tab">Tab (\t)</option>
            <option value=";">Semicolon (;)</option>
            <option value=",">Comma (,)</option>
            <option value="|">Pipe (|)</option>
            <option value="line">{t('delimLine')}</option>
          </select>
        </label>

        <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={batch.hasHeader}
            onChange={(e) => onHasHeaderChange(e.target.checked)}
            className="accent-blue-600"
          />
          <span>{t('hasHeaderLabel')}</span>
        </label>
      </div>

      {/* Variable Chips & Batch Add Actions */}
      {batch.headers.length > 0 && (
        <div className="flex flex-col gap-2 pt-1 border-t border-slate-200 dark:border-[#262d3b]">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{t('chipsHint')}</span>
            {batch.headers.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => onInsertVariableChip(h)}
                className="px-2 py-0.5 rounded text-[11px] font-mono-num bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60"
              >
                {`{{${h}}}`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onAutoMapColumns}
              className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                !hasMappedPlaceholders
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100'
              }`}
            >
              {t('btnAutoMapColumns')}
            </button>
            <button
              type="button"
              onClick={onBatchAddRows}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t('btnBatchAddData')}</span>
            </button>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={linkBatch}
                onChange={(e) => onChangeLinkBatch(e.target.checked)}
                className="accent-blue-600"
              />
              <span>{t('impLinkBatchLabel')}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={addSpacers}
                onChange={(e) => onChangeAddSpacers(e.target.checked)}
                className="accent-blue-600"
              />
              <span>{t('impAddSpacersLabel')}</span>
            </label>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('batchPreviewRowHint')}
          </p>
        </div>
      )}

      {/* Compact Data Table */}
      {batch.records.length > 0 && (
        <div className="max-h-44 overflow-auto rounded-md border border-slate-200 dark:border-[#262d3b]">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-100 dark:bg-[#191e28] text-slate-600 dark:text-slate-300">
              <tr>
                <th className="w-8 px-2 py-1.5 text-left border-b border-slate-200 dark:border-[#262d3b]">✓</th>
                <th className="w-8 px-2 py-1.5 text-left border-b border-slate-200 dark:border-[#262d3b]">#</th>
                {batch.headers.map((h, i) => (
                  <th
                    key={i}
                    className="px-2 py-1.5 text-left border-b border-slate-200 dark:border-[#262d3b] whitespace-nowrap font-medium"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {batch.records.map((row, rIdx) => {
                const isPreview = rIdx === batch.previewRecordIdx;
                return (
                  <tr
                    key={rIdx}
                    onClick={() => onSelectPreviewRow(rIdx)}
                    className={`cursor-pointer border-b border-slate-100 dark:border-[#202633] ${
                      isPreview
                        ? 'bg-blue-50/80 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-[#1a202b]'
                    }`}
                  >
                    <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={checkedSet.has(rIdx)}
                        onChange={() => onToggleRowChecked(rIdx)}
                        className="accent-blue-600"
                      />
                    </td>
                    <td className="px-2 py-1 font-mono-num text-slate-400">{rIdx + 1}</td>
                    {batch.headers.map((_, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-2 py-1 whitespace-nowrap text-slate-800 dark:text-slate-200 max-w-[200px] truncate"
                      >
                        {row[cIdx] || ''}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
