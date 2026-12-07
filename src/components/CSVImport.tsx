import React, { useState, useCallback } from 'react';
import { Upload, FileText, Check, AlertTriangle, ArrowRight, RefreshCw, Database } from 'lucide-react';
import Papa from 'papaparse';
import type { ColumnMapping } from '../types';
import { detectColumns, isRawCryptoComCSV } from '../utils/csvParser';

interface Props {
  onUpload: (csvText: string, mapping: ColumnMapping) => void;
  isLoading: boolean;
  hasData: boolean;
}

const PRELOADED_CSV_URL = `${import.meta.env.BASE_URL}crypto_transactions_converted.csv`;

const PRELOADED_MAPPING: ColumnMapping = {
  date: 'date',
  ticker: 'ticker',
  type: 'type',
  quantity: 'quantity',
  price: 'price',
  total: 'total',
  notes: 'notes',
};

const COLUMN_OPTIONS = [
  { key: 'date', label: 'Date', required: true },
  { key: 'assetName', label: 'Asset Name', required: false },
  { key: 'ticker', label: 'Ticker/Symbol', required: true },
  { key: 'type', label: 'Transaction Type', required: true },
  { key: 'quantity', label: 'Quantity/Amount', required: true },
  { key: 'price', label: 'Price per Unit', required: false },
  { key: 'total', label: 'Total Value', required: false },
  { key: 'fee', label: 'Fee', required: false },
  { key: 'feeCurrency', label: 'Fee Currency', required: false },
  { key: 'source', label: 'Source/Exchange', required: false },
  { key: 'txHash', label: 'Transaction Hash', required: false },
  { key: 'notes', label: 'Notes', required: false },
];

export default function CSVImport({ onUpload, isLoading, hasData }: Props) {
  const [step, setStep] = useState<'upload' | 'map' | 'preview'>('upload');
  const [csvText, setCsvText] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith('.csv')) {
      alert('Please upload a CSV file');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setCsvText(text);
      
      // Parse headers and preview
      const parsed = Papa.parse<Record<string, string>>(text, { header: true, preview: 6 });
      if (parsed.meta.fields) {
        setHeaders(parsed.meta.fields);
        setPreviewRows(parsed.data);
        
        // Auto-detect raw Crypto.com format
        if (isRawCryptoComCSV(parsed.meta.fields)) {
          // Skip mapping and import directly
          onUpload(text, {});
          return;
        }
        
        // Auto-detect columns for generic CSV
        const detected = detectColumns(parsed.meta.fields);
        setMapping(detected);
        setStep('map');
      }
    };
    reader.readAsText(file);
  }, [onUpload]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleImport = () => {
    // Validate required fields
    const requiredFields = ['date', 'ticker', 'type', 'quantity'];
    const missing = requiredFields.filter(f => !mapping[f as keyof ColumnMapping]);
    if (missing.length > 0) {
      alert(`Missing required fields: ${missing.join(', ')}`);
      return;
    }
    onUpload(csvText, mapping);
  };

  const handleAutoLoad = useCallback(async () => {
    try {
      const response = await fetch(PRELOADED_CSV_URL);
      if (!response.ok) throw new Error('Pre-loaded data not found');
      const text = await response.text();
      onUpload(text, PRELOADED_MAPPING);
    } catch (err) {
      alert('Failed to load pre-loaded data: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  }, [onUpload]);

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      {/* Step Indicator */}
      <div className="flex items-center gap-4 mb-8">
        {[
          { key: 'upload', label: 'Upload CSV' },
          { key: 'map', label: 'Map Columns' },
          { key: 'preview', label: 'Import' },
        ].map((s, i) => (
          <React.Fragment key={s.key}>
            <div className={`flex items-center gap-2 ${step === s.key ? 'text-lens-accent' : 'text-lens-muted'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold
                ${step === s.key ? 'bg-lens-accent text-white' : 'bg-lens-border text-lens-muted'}`}>
                {i + 1}
              </div>
              <span className="font-medium">{s.label}</span>
            </div>
            {i < 2 && <div className="flex-1 h-px bg-lens-border" />}
          </React.Fragment>
        ))}
      </div>

      {step === 'upload' && (
        <div className="glass-card p-12 text-center">
          <div
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            className={`border-2 border-dashed rounded-xl p-12 transition-all duration-200
              ${dragOver 
                ? 'border-lens-accent bg-lens-accent/5' 
                : 'border-lens-border hover:border-lens-accent/50'}`}
          >
            <Upload className="w-16 h-16 text-lens-accent mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              Drop your transaction CSV here
            </h3>
            <p className="text-lens-muted mb-2">
              Supports exports from Crypto.com, Coinbase, Binance, and most exchanges
            </p>
            <p className="text-xs text-lens-accent mb-6">
              Crypto.com raw CSV is auto-detected — no conversion needed!
            </p>
            <label className="btn-primary cursor-pointer inline-block">
              <input 
                type="file" 
                accept=".csv" 
                onChange={handleFileInput}
                className="hidden"
              />
              Choose File
            </label>
            <div className="mt-4">
              <button
                onClick={handleAutoLoad}
                disabled={isLoading}
                className="btn-primary bg-lens-success hover:bg-lens-success/80 flex items-center gap-2 mx-auto"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                {isLoading ? 'Loading...' : 'Load My Transactions'}
              </button>
              <p className="text-xs text-lens-muted mt-2">Auto-load your merged Crypto.com transaction history</p>
            </div>
          </div>

          {hasData && (
            <div className="mt-6 p-4 bg-lens-success/10 border border-lens-success/30 rounded-lg">
              <p className="text-lens-success flex items-center gap-2 justify-center">
                <Check className="w-5 h-5" />
                You already have portfolio data loaded. Importing new data will replace it.
              </p>
            </div>
          )}

          <div className="mt-8 grid grid-cols-3 gap-4 text-left">
            <div className="p-4 bg-lens-bg rounded-lg">
              <FileText className="w-5 h-5 text-lens-accent mb-2" />
              <p className="text-sm font-medium text-white">Auto-Detect Columns</p>
              <p className="text-xs text-lens-muted mt-1">Automatically maps common CSV formats</p>
            </div>
            <div className="p-4 bg-lens-bg rounded-lg">
              <AlertTriangle className="w-5 h-5 text-lens-warning mb-2" />
              <p className="text-sm font-medium text-white">Validation</p>
              <p className="text-xs text-lens-muted mt-1">Flags missing data and potential issues</p>
            </div>
            <div className="p-4 bg-lens-bg rounded-lg">
              <Check className="w-5 h-5 text-lens-success mb-2" />
              <p className="text-sm font-medium text-white">Local Storage</p>
              <p className="text-xs text-lens-muted mt-1">Your data stays on your device</p>
            </div>
          </div>
        </div>
      )}

      {step === 'map' && (
        <div className="glass-card p-8 animate-fade-in">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-white">Map CSV Columns</h3>
            <button onClick={() => setStep('upload')} className="text-lens-muted hover:text-white text-sm">
              ← Back to Upload
            </button>
          </div>

          <p className="text-lens-muted mb-6">
            Match your CSV columns to the required fields. Auto-detected columns are pre-selected.
          </p>

          <div className="space-y-4">
            {COLUMN_OPTIONS.map(col => (
              <div key={col.key} className="flex items-center gap-4">
                <label className="w-40 text-sm font-medium text-white flex items-center gap-1">
                  {col.label}
                  {col.required && <span className="text-lens-danger">*</span>}
                </label>
                <select
                  value={mapping[col.key as keyof ColumnMapping] || ''}
                  onChange={(e) => setMapping(prev => ({ ...prev, [col.key]: e.target.value || undefined }))}
                  className="input-field flex-1"
                >
                  <option value="">-- Select Column --</option>
                  {headers.map(h => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                {mapping[col.key as keyof ColumnMapping] && (
                  <Check className="w-5 h-5 text-lens-success flex-shrink-0" />
                )}
              </div>
            ))}
          </div>

          {/* Preview */}
          {previewRows.length > 0 && (
            <div className="mt-8">
              <h4 className="text-sm font-medium text-white mb-3">Preview (first 5 rows)</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-lens-border">
                      {headers.slice(0, 6).map(h => (
                        <th key={h} className="text-left px-3 py-2 text-lens-muted font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.slice(0, 5).map((row, i) => (
                      <tr key={i} className="border-b border-lens-border/50">
                        {headers.slice(0, 6).map(h => (
                          <td key={h} className="px-3 py-2 text-lens-text-secondary truncate max-w-[150px]">
                            {row[h]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="mt-8 flex justify-end gap-4">
            <button onClick={() => setStep('upload')} className="btn-secondary">
              Back
            </button>
            <button onClick={handleImport} disabled={isLoading} className="btn-primary flex items-center gap-2">
              {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              {isLoading ? 'Importing...' : 'Import Transactions'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
