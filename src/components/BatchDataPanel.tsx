import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Globe,
  Layers,
  Link2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { BatchDataState } from '../types';
import type { DictKey } from '../i18n/translations';
import {
  evaluateBatchRowStatuses,
  formatShortTimestamp,
  supportsLiveLocalFile,
} from '../engine/dataSync';

interface BatchDataPanelProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  batch: BatchDataState;
  linkBatch: boolean;
  addSpacers: boolean;
  hasLiveFileHandle: boolean;
  isSyncing: boolean;
  onChangeLinkBatch: (val: boolean) => void;
  onChangeAddSpacers: (val: boolean) => void;
  onPasteTextChange: (text: string) => void;
  onDirectionChange: (dir: 'rows' | 'cols') => void;
  onDelimiterChange: (delim: BatchDataState['delimiter']) => void;
  onHasHeaderChange: (hasHeader: boolean) => void;
  onToggleRowChecked: (rowIdx: number) => void;
  onToggleAllVisibleChecked: (rowIndices: number[], check: boolean) => void;
  onSelectPreviewRow: (rowIdx: number) => void;
  onChooseDataFile: (file: File) => void;
  onLinkLocalFile: () => void;
  onConnectUrlSource: (url: string, authHeaderName: string, authHeaderValue: string) => void;
  onCheckUpdatesNow: () => void;
  onKeyColumnChange: (keyColumn: string) => void;
  onAutoPollChange: (sec: number) => void;
  onMarkRowsPrinted: (rowIndices: number[]) => void;
  onUnmarkRowsPrinted: (rowIndices: number[]) => void;
  onClearData: () => void;
  onInsertVariableChip: (header: string) => void;
  onAutoMapColumns: () => void;
  onBatchAddRows: () => void;
  onBatchAddNewAndUpdated: () => void;
  hasMappedPlaceholders: boolean;
}

type StatusFilter = 'all' | 'needs_print' | 'printed';

export const BatchDataPanel: React.FC<BatchDataPanelProps> = ({
  t,
  batch,
  linkBatch,
  addSpacers,
  hasLiveFileHandle,
  isSyncing,
  onChangeLinkBatch,
  onChangeAddSpacers,
  onPasteTextChange,
  onDirectionChange,
  onDelimiterChange,
  onHasHeaderChange,
  onToggleRowChecked,
  onToggleAllVisibleChecked,
  onSelectPreviewRow,
  onChooseDataFile,
  onLinkLocalFile,
  onConnectUrlSource,
  onCheckUpdatesNow,
  onKeyColumnChange,
  onAutoPollChange,
  onMarkRowsPrinted,
  onUnmarkRowsPrinted,
  onClearData,
  onInsertVariableChip,
  onAutoMapColumns,
  onBatchAddRows,
  onBatchAddNewAndUpdated,
  hasMappedPlaceholders,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [showUrlBar, setShowUrlBar] = useState(false);
  const [urlDraft, setUrlDraft] = useState(batch.sourceConfig.url || '');
  const [authNameDraft, setAuthNameDraft] = useState(batch.sourceConfig.authHeaderName || '');
  const [authValueDraft, setAuthValueDraft] = useState(batch.sourceConfig.authHeaderValue || '');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const canLiveLink = supportsLiveLocalFile();
  const checkedSet = new Set(batch.checkedRows);

  const evaluation = useMemo(
    () =>
      evaluateBatchRowStatuses(
        batch.headers,
        batch.records,
        batch.sourceConfig.keyColumn,
        batch.printLedger
      ),
    [batch.headers, batch.records, batch.sourceConfig.keyColumn, batch.printLedger]
  );

  const needsPrintCount = evaluation.newCount + evaluation.updatedCount;

  const visibleRows = useMemo(() => {
    if (statusFilter === 'needs_print') {
      return evaluation.rows.filter((r) => r.status === 'new' || r.status === 'updated');
    }
    if (statusFilter === 'printed') {
      return evaluation.rows.filter((r) => r.status === 'printed');
    }
    return evaluation.rows;
  }, [evaluation.rows, statusFilter]);

  const allVisibleChecked =
    visibleRows.length > 0 && visibleRows.every((r) => checkedSet.has(r.rowIdx));

  const isSourceConnected =
    batch.sourceConfig.mode === 'url'
      ? Boolean(batch.sourceConfig.url)
      : batch.sourceConfig.mode === 'local_file' && Boolean(batch.sourceConfig.sourceLabel);

  const canAutoPoll =
    (batch.sourceConfig.mode === 'url' && Boolean(batch.sourceConfig.url)) ||
    (batch.sourceConfig.mode === 'local_file' && hasLiveFileHandle);

  const openUrlConnectPanel = () => {
    setUrlDraft(batch.sourceConfig.url || urlDraft);
    setAuthNameDraft(batch.sourceConfig.authHeaderName || authNameDraft);
    setAuthValueDraft(batch.sourceConfig.authHeaderValue || authValueDraft);
    setShowUrlBar((prev) => !prev);
  };

  return (
    <div className="bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#262d3b] rounded-lg p-3 flex flex-col gap-2.5 text-xs">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <FileSpreadsheet className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {t('dataSourceTitle')}
          </h2>

          {batch.sourceConfig.sourceLabel && (
            <span className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[220px]">
              · {batch.sourceConfig.mode === 'url' ? 'URL: ' : 'File: '}
              {batch.sourceConfig.sourceLabel}
              {batch.sourceConfig.lastCheckedAt && (
                <span className="text-slate-400 dark:text-slate-500">
                  {' '}
                  ({formatShortTimestamp(batch.sourceConfig.lastCheckedAt)})
                </span>
              )}
            </span>
          )}

          {batch.statusMessage && (
            <span
              className={`font-mono-num text-[11px] ${
                batch.statusIsError
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {batch.statusMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {canLiveLink ? (
            <button
              type="button"
              onClick={onLinkLocalFile}
              title={t('linkLocalFileTip')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>{t('btnLinkLocalFile')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              {t('btnChooseFile')}
            </button>
          )}

          <button
            type="button"
            onClick={openUrlConnectPanel}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
              showUrlBar || batch.sourceConfig.mode === 'url'
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t('btnConnectUrl')}</span>
          </button>

          {isSourceConnected && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => {
                if (batch.sourceConfig.mode === 'local_file' && !hasLiveFileHandle) {
                  if (canLiveLink) onLinkLocalFile();
                  else fileRef.current?.click();
                } else {
                  onCheckUpdatesNow();
                }
              }}
              title={
                batch.sourceConfig.mode === 'local_file' && !hasLiveFileHandle
                  ? t('relinkFileHint')
                  : t('btnCheckUpdates')
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {batch.sourceConfig.mode === 'local_file' && !hasLiveFileHandle
                  ? t('btnRelinkFile')
                  : t('btnCheckUpdates')}
              </span>
            </button>
          )}

          {canAutoPoll && (
            <label className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <span>{t('autoCheckLabel')}</span>
              <select
                value={batch.sourceConfig.autoPollSec}
                onChange={(e) => onAutoPollChange(Number(e.target.value))}
                className="studio-input px-1.5 py-0.5 text-slate-800 dark:text-slate-100"
              >
                <option value={0}>{t('autoCheckOff')}</option>
                <option value={15}>15s</option>
                <option value={30}>30s</option>
                <option value={60}>60s</option>
                <option value={300}>5m</option>
              </select>
            </label>
          )}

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
            accept=".xlsx,.csv,.tsv,.txt,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onChooseDataFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Collapsible URL / SharePoint / API Connector */}
      {showUrlBar && (
        <div className="p-2.5 rounded-md bg-slate-50 dark:bg-[#10141c] border border-slate-200 dark:border-[#262d3b] flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder={t('urlSourcePlaceholder')}
              className="studio-input flex-1 min-w-[240px] px-2.5 py-1 font-mono-num text-xs"
            />
            <button
              type="button"
              disabled={isSyncing || !urlDraft.trim()}
              onClick={() => onConnectUrlSource(urlDraft.trim(), authNameDraft.trim(), authValueDraft.trim())}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{t('btnFetchUrl')}</span>
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            <input
              type="text"
              value={authNameDraft}
              onChange={(e) => setAuthNameDraft(e.target.value)}
              placeholder={t('authHeaderNamePlaceholder')}
              className="studio-input w-44 px-2 py-0.5 font-mono-num text-[11px]"
            />
            <input
              type="password"
              value={authValueDraft}
              onChange={(e) => setAuthValueDraft(e.target.value)}
              placeholder={t('authHeaderValuePlaceholder')}
              className="studio-input flex-1 min-w-[180px] px-2 py-0.5 font-mono-num text-[11px]"
            />
            <span className="text-slate-500 dark:text-slate-400">
              {t('authMemoryOnlyNote')}
            </span>
          </div>
        </div>
      )}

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

        {batch.headers.length > 0 && (
          <label className="inline-flex items-center gap-1.5 ml-auto">
            <span className="text-slate-500 dark:text-slate-400">{t('keyColumnLabel')}</span>
            <select
              value={batch.sourceConfig.keyColumn}
              onChange={(e) => onKeyColumnChange(e.target.value)}
              className="studio-input px-1.5 py-0.5"
            >
              <option value="__auto__">
                {t('keyColumnAuto', {
                  col:
                    evaluation.effectiveKeyColumn === '__row__'
                      ? '#'
                      : evaluation.effectiveKeyColumn,
                })}
              </option>
              {batch.headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
              <option value="__row__">{t('keyColumnRowNum')}</option>
            </select>
          </label>
        )}
      </div>

      {/* Variable Chips & Batch Add Actions */}
      {batch.headers.length > 0 && (
        <div className="flex flex-col gap-2 pt-1.5 border-t border-slate-200 dark:border-[#262d3b]">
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

          <div className="flex items-center gap-2 flex-wrap">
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

            {needsPrintCount > 0 && (
              <button
                type="button"
                onClick={onBatchAddNewAndUpdated}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('btnAddNewAndUpdated', { n: needsPrintCount })}</span>
              </button>
            )}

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

      {/* Print Ledger Summary & Status Filter Bar */}
      {batch.records.length > 0 && (
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1.5 border-t border-slate-200 dark:border-[#262d3b]">
          {/* Clean unboxed summary counts */}
          <div className="flex items-center gap-2 font-mono-num text-[11px]">
            <span className="text-blue-600 dark:text-blue-400 font-medium">
              {evaluation.newCount} {t('statusNew')}
            </span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-amber-600 dark:text-amber-400 font-medium">
              {evaluation.updatedCount} {t('statusUpdated')}
            </span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              {evaluation.printedCount} {t('statusPrinted')}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Segmented Filter */}
            <div
              role="group"
              aria-label="Filter rows by print status"
              className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]"
            >
              {(
                [
                  { id: 'all', label: `${t('filterAll')} (${evaluation.rows.length})` },
                  { id: 'needs_print', label: `${t('filterNeedsPrint')} (${needsPrintCount})` },
                  { id: 'printed', label: `${t('filterPrinted')} (${evaluation.printedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {batch.checkedRows.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onMarkRowsPrinted(batch.checkedRows)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-[#212734] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 whitespace-nowrap"
                >
                  <Check className="w-3 h-3" />
                  <span>{t('btnMarkCheckedPrinted')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUnmarkRowsPrinted(batch.checkedRows)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-[#212734] hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-700 dark:text-slate-200 hover:text-amber-700 dark:hover:text-amber-400 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('btnResetCheckedPrinted')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Data Table with Status Column */}
      {batch.records.length > 0 && (
        <div className="max-h-52 overflow-auto rounded-md border border-slate-200 dark:border-[#262d3b]">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-100 dark:bg-[#191e28] text-slate-600 dark:text-slate-300 z-10">
              <tr>
                <th className="w-8 px-2 py-1.5 text-left border-b border-slate-200 dark:border-[#262d3b]">
                  <input
                    type="checkbox"
                    checked={allVisibleChecked}
                    onChange={(e) =>
                      onToggleAllVisibleChecked(
                        visibleRows.map((r) => r.rowIdx),
                        e.target.checked
                      )
                    }
                    className="accent-blue-600"
                    title={t('btnSelAll')}
                  />
                </th>
                <th className="w-8 px-2 py-1.5 text-left border-b border-slate-200 dark:border-[#262d3b]">
                  #
                </th>
                <th className="px-2 py-1.5 text-left border-b border-slate-200 dark:border-[#262d3b] whitespace-nowrap font-medium">
                  {t('statusColHeader')}
                </th>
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
              {visibleRows.map((ev) => {
                const row = batch.records[ev.rowIdx] || [];
                const isPreview = ev.rowIdx === batch.previewRecordIdx;
                const changedTooltip =
                  ev.status === 'updated' && ev.changedFields.length > 0
                    ? `${t('changedColsPrefix')}: ${ev.changedFields.join(', ')}`
                    : ev.ledgerEntry?.lastPrintedAt
                      ? `${t('lastPrintedPrefix')}: ${new Date(ev.ledgerEntry.lastPrintedAt).toLocaleString()}`
                      : '';
                return (
                  <tr
                    key={ev.rowIdx}
                    onClick={() => onSelectPreviewRow(ev.rowIdx)}
                    className={`cursor-pointer border-b border-slate-100 dark:border-[#202633] ${
                      isPreview
                        ? 'bg-blue-50/80 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-[#1a202b]'
                    }`}
                  >
                    <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={checkedSet.has(ev.rowIdx)}
                        onChange={() => onToggleRowChecked(ev.rowIdx)}
                        className="accent-blue-600"
                      />
                    </td>
                    <td className="px-2 py-1 font-mono-num text-slate-400">{ev.rowIdx + 1}</td>
                    <td
                      className="px-2 py-1 whitespace-nowrap"
                      title={changedTooltip}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        {ev.status === 'new' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                            <Sparkles className="w-3 h-3" />
                            <span>{t('statusNew')}</span>
                          </span>
                        )}
                        {ev.status === 'updated' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            <AlertCircle className="w-3 h-3" />
                            <span>{t('statusUpdated')}</span>
                          </span>
                        )}
                        {ev.status === 'printed' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 font-mono-num">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              {t('statusPrinted')}
                              {ev.ledgerEntry && ev.ledgerEntry.printCount > 1
                                ? ` ×${ev.ledgerEntry.printCount}`
                                : ''}
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            ev.status === 'printed'
                              ? onUnmarkRowsPrinted([ev.rowIdx])
                              : onMarkRowsPrinted([ev.rowIdx])
                          }
                          title={
                            ev.status === 'printed'
                              ? t('manualMarkUnprintedTip')
                              : t('manualMarkPrintedTip')
                          }
                          className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#2a3242]"
                        >
                          {ev.status === 'printed' ? (
                            <RotateCcw className="w-3 h-3" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </td>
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
              {visibleRows.length === 0 && (
                <tr>
                  <td
                    colSpan={batch.headers.length + 3}
                    className="px-3 py-4 text-center text-slate-400 dark:text-slate-500"
                  >
                    {t('noRowsMatchFilter')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
