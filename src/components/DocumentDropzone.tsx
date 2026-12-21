import { useRef, useState } from 'react';
import { Upload, FileText, X, RefreshCw } from 'lucide-react';
import { UploadedDocMeta } from '../types';

interface DocumentDropzoneProps {
  uploadedDoc: UploadedDocMeta | null;
  isUploading: boolean;
  onUploadFile: (file: File) => void;
  onClearDoc: () => void;
  compact?: boolean;
}

export function DocumentDropzone({
  uploadedDoc,
  isUploading,
  onUploadFile,
  onClearDoc,
  compact = false,
}: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onUploadFile(files[0]);
    if (inputRef.current) inputRef.current.value = '';
  };

  if (uploadedDoc) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-sm dark:border-blue-900/70 dark:bg-blue-950/35">
        <div className="flex min-w-0 items-center gap-2.5">
          <FileText className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <div className="min-w-0">
            <span className="truncate font-medium text-[#111827] dark:text-white">
              {uploadedDoc.filename}
            </span>
            <span className="ml-2 font-mono-tabular text-xs text-[#4B5563] dark:text-[#94A3B8]">
              {uploadedDoc.wordCount.toLocaleString()} words · {uploadedDoc.paragraphCount} paragraphs
              {uploadedDoc.pageCount ? ` · ${uploadedDoc.pageCount} pages` : ''}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept=".docx,.pdf,.txt,.md,.markdown"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] transition-colors hover:bg-blue-100 cursor-pointer dark:text-[#60A5FA] dark:hover:bg-blue-900/50"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={onClearDoc}
            aria-label="Remove uploaded document metadata"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-white hover:text-[#111827] cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#1E2430] dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed px-4 transition-colors sm:flex-row sm:items-center ${
        compact ? 'py-2.5' : 'py-3.5'
      } ${
        dragActive
          ? 'border-[#1D4ED8] bg-blue-50/70 dark:border-[#3B82F6] dark:bg-blue-950/35'
          : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8] dark:border-[#2A3242] dark:bg-[#141922] dark:hover:border-[#475569]'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#1D4ED8] dark:bg-[#1E2430] dark:text-[#60A5FA]">
          {isUploading ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
        </div>
        <div>
          <p className="text-sm font-medium text-[#111827] dark:text-white">
            {isUploading ? 'Reading document…' : 'Upload a document to humanize & export'}
          </p>
          <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
            DOCX, PDF, TXT, or MD · Supports 2,000–10,000+ words with automatic section chunking
          </p>
        </div>
      </div>

      <div className="w-full sm:w-auto">
        <input
          ref={inputRef}
          type="file"
          accept=".docx,.pdf,.txt,.md,.markdown"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-[#F9FAFB] px-4 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F1F5F9] disabled:opacity-50 whitespace-nowrap sm:w-auto cursor-pointer dark:border-[#334155] dark:bg-[#1B2230] dark:text-white dark:hover:bg-[#232C3D]"
        >
          {isUploading ? 'Extracting…' : 'Choose File'}
        </button>
      </div>
    </div>
  );
}
