'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import AnalysisReportModal from '../components/AnalysisReportModal';
import { JetBrains_Mono } from 'next/font/google';
import { useAccount, useBalance } from 'wagmi';
import { useAccountModal, useConnectModal } from '@rainbow-me/rainbowkit';
import FileTree, { DRAG_MIME } from '../components/FileTree';
import {
  FileNode, languageFor, treeFromFileList, treeFromDirectoryHandle, readFileNode, findFirstFile,
  removeNode, collectFilePaths, insertNode, collectAllPaths, moveNode, renameNode, findNode,
} from '../lib/fileTree';
import DeployPanel from '../components/DeployPanel';
import { analyzeContractOnMonad, MonadApiError, type MonadAnalysisResponse } from '../lib/monadApi';
import { saveAnalysisRecord } from '../lib/analysisHistory';
import type { CodeMarker } from '../components/CodeEditor';

const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '700'] });

const CodeEditor = dynamic(() => import('../components/CodeEditor'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-[#6b7280] text-sm">booting editor…</div>,
});

const DEMO_PATH = 'Contract.sol';
const DEMO_CODE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract HelloWorld {
    string public greeting = "Hello, World!";

    function setGreeting(string memory _greeting) public {
        greeting = _greeting;
    }
}
`;

type VerifyStatus = 'idle' | 'verifying' | 'success' | 'caution' | 'error';
interface LogLine { id: number; text: string; tone: 'default' | 'success' | 'error' | 'muted'; }
let logId = 0;
const nextId = () => ++logId;

function IconSpinner() {
  return (
    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
function IconCheck() {
  return <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M13.5 4.5l-6.4 7L2.5 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function IconX() {
  return <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
}
function IconFolderPlus() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M1.5 3.5h4l1.5 2h7.5v7.5h-13v-9.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M8 7.5v4M6 9.5h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
function IconFilePlus() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M3.5 1.5h5l3 3v9.5h-8v-12.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M6.5 8.5h3M8 7v3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
function IconNewFile() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M3.5 1.5h5l3 3v9.5h-8v-12.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M11 9.5v3.5M9.25 11.25h3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
function IconNewFolder() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M1.5 3.5h4l1.5 2h7.5v7.5h-13v-9.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M11 9.5v3.5M9.25 11.25h3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
function IconWallet() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
      <rect x="1.5" y="4" width="13" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1.5 6.5h13" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="11.5" cy="9.5" r="1" fill="currentColor" />
    </svg>
  );
}
function IconDashboard() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
      <rect x="1.5" y="1.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <rect x="8.5" y="1.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <rect x="1.5" y="8.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <rect x="8.5" y="8.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
function IconAnalyze() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
      <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M5 7l1.5 1.5L9.5 5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function truncate(hex: string) {
  return `${hex.slice(0, 6)}…${hex.slice(-4)}`;
}

export default function Page() {
  const [tree, setTree] = useState<FileNode[]>([{ name: DEMO_PATH, path: DEMO_PATH, kind: 'file' }]);
  const [contents, setContents] = useState<Record<string, string>>({ [DEMO_PATH]: DEMO_CODE });
  const [original, setOriginal] = useState<Record<string, string>>({ [DEMO_PATH]: DEMO_CODE });
  const [tabs, setTabs] = useState<string[]>([DEMO_PATH]);
  const [activePath, setActivePath] = useState<string>(DEMO_PATH);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [activeDir, setActiveDir] = useState<string | null>(null);

  const [status, setStatus] = useState<VerifyStatus>('idle');
  const [logs, setLogs] = useState<LogLine[]>([{ id: nextId(), text: 'ready — open a file or folder to get started', tone: 'muted' }]);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deployPanelOpen, setDeployPanelOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const [creatingFile, setCreatingFile] = useState(false);
  const [draftFileName, setDraftFileName] = useState('');
  const [focusToken, setFocusToken] = useState(0);
  const newFileInputRef = useRef<HTMLInputElement>(null);

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [draftFolderName, setDraftFolderName] = useState('');
  const newFolderInputRef = useRef<HTMLInputElement>(null);

  const [consoleHeight, setConsoleHeight] = useState(144);
  const consoleDragRef = useRef<{ startY: number; startHeight: number } | null>(null);
  const [consoleTab, setConsoleTab] = useState<'console' | 'problems'>('console');
  const [lastAnalysis, setLastAnalysis] = useState<{ path: string; result: MonadAnalysisResponse } | null>(null);

  const { address, isConnected } = useAccount();
  const { data: balance } = useBalance({ address });
  const { openConnectModal } = useConnectModal();
  const { openAccountModal } = useAccountModal();

  const dirty = useMemo(
    () => new Set(Object.keys(contents).filter((p) => contents[p] !== original[p])),
    [contents, original]
  );

  const codeMarkers: CodeMarker[] = useMemo(() => {
    if (!lastAnalysis || lastAnalysis.path !== activePath) return [];
    return lastAnalysis.result.portability.issues
      .filter((f): f is typeof f & { line: number } => f.line != null)
      .map((f) => ({
        line: f.line,
        severity: f.severity === 'ERROR' ? 'error' : f.severity === 'WARNING' ? 'warning' : 'info',
        message: `${f.category} — ${f.message}`,
      }));
  }, [lastAnalysis, activePath]);

  const pushLog = useCallback((text: string, tone: LogLine['tone'] = 'default') => {
    setLogs((prev) => [...prev.slice(-49), { id: nextId(), text, tone }]);
  }, []);

  // --- open a single file node into the editor/tabs ---
  const openNode = useCallback(async (node: FileNode) => {
    if (node.kind !== 'file') return;
    if (!(node.path in contents)) {
      const text = await readFileNode(node);
      setContents((prev) => ({ ...prev, [node.path]: text }));
      setOriginal((prev) => ({ ...prev, [node.path]: text }));
    }
    setTabs((prev) => (prev.includes(node.path) ? prev : [...prev, node.path]));
    setActivePath(node.path);
  }, [contents]);

  const closeTab = useCallback((path: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setTabs((prev) => {
      const next = prev.filter((p) => p !== path);
      if (activePath === path) setActivePath(next[next.length - 1] ?? '');
      return next;
    });
  }, [activePath]);

  const toggleExpand = useCallback((path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(path) ? next.delete(path) : next.add(path);
      return next;
    });
    setActiveDir(path);
  }, []);

  // --- delete a file or folder (and everything under it) from the explorer ---
  const handleDeleteNode = useCallback((node: FileNode, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const removedPaths = new Set(collectFilePaths(node));

    setTree((prev) => removeNode(prev, node.path));
    setContents((prev) => {
      const next = { ...prev };
      removedPaths.forEach((p) => delete next[p]);
      return next;
    });
    setOriginal((prev) => {
      const next = { ...prev };
      removedPaths.forEach((p) => delete next[p]);
      return next;
    });
    const nextTabs = tabs.filter((p) => !removedPaths.has(p));
    setTabs(nextTabs);
    if (removedPaths.has(activePath)) {
      setActivePath(nextTabs[nextTabs.length - 1] ?? '');
    }
    setExpanded((prev) => {
      const next = new Set(prev);
      next.delete(node.path);
      return next;
    });
    setActiveDir((prev) => (prev === node.path || (prev && prev.startsWith(`${node.path}/`)) ? null : prev));
    pushLog(`deleted "${node.name}"`, 'muted');
  }, [pushLog, tabs, activePath]);

  // --- apply a tree op's {tree, pathMap} result to every path-keyed piece of state ---
  const applyPathMap = useCallback((nextTree: FileNode[], pathMap: Map<string, string>) => {
    const remap = (p: string) => pathMap.get(p) ?? p;
    setTree(nextTree);
    setContents((prev) => {
      const next: Record<string, string> = {};
      Object.entries(prev).forEach(([p, v]) => { next[remap(p)] = v; });
      return next;
    });
    setOriginal((prev) => {
      const next: Record<string, string> = {};
      Object.entries(prev).forEach(([p, v]) => { next[remap(p)] = v; });
      return next;
    });
    setTabs((prev) => prev.map(remap));
    setActivePath((prev) => remap(prev));
    setExpanded((prev) => new Set([...prev].map(remap)));
    setActiveDir((prev) => (prev ? remap(prev) : prev));
  }, []);

  // --- move a file/folder into another existing folder (or back to the root) ---
  const handleMoveNode = useCallback((sourcePath: string, targetDirPath: string | null) => {
    const result = moveNode(tree, sourcePath, targetDirPath);
    if (!result) return;
    applyPathMap(result.tree, result.pathMap);
    pushLog(`moved "${sourcePath}" → ${targetDirPath ?? '/'}`, 'muted');
  }, [tree, pushLog, applyPathMap]);

  // --- rename a file/folder in place ---
  const handleRenameNode = useCallback((path: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const result = renameNode(tree, path, trimmed);
    if (!result) return;
    applyPathMap(result.tree, result.pathMap);
    pushLog(`renamed "${path}" → "${trimmed}"`, 'muted');
  }, [tree, pushLog, applyPathMap]);

  // --- New File: reveal an inline filename prompt at the top of the explorer ---
  const startNewFile = useCallback(() => {
    if (creatingFile) {
      newFileInputRef.current?.focus();
      return;
    }
    setCreatingFolder(false);
    setDraftFolderName('');
    setDraftFileName('');
    setCreatingFile(true);
  }, [creatingFile]);

  const cancelNewFile = useCallback(() => {
    setCreatingFile(false);
    setDraftFileName('');
  }, []);

  const confirmNewFile = useCallback(() => {
    const name = draftFileName.trim();
    setCreatingFile(false);
    setDraftFileName('');
    if (!name) return;

    const path = activeDir ? `${activeDir}/${name}` : name;
    if (collectAllPaths(tree).includes(path)) return;

    setTree((prev) => insertNode(prev, activeDir, { name, path, kind: 'file' }));
    setContents((prev) => ({ ...prev, [path]: '' }));
    setOriginal((prev) => ({ ...prev, [path]: '' }));
    setTabs((prev) => (prev.includes(path) ? prev : [...prev, path]));
    setActivePath(path);
    setFocusToken((t) => t + 1);
    pushLog(`created "${path}"`, 'muted');
  }, [draftFileName, pushLog, activeDir, tree]);

  // --- New Folder: reveal an inline folder-name prompt at the top of the explorer ---
  const startNewFolder = useCallback(() => {
    if (creatingFolder) {
      newFolderInputRef.current?.focus();
      return;
    }
    setCreatingFile(false);
    setDraftFileName('');
    setDraftFolderName('');
    setCreatingFolder(true);
  }, [creatingFolder]);

  const cancelNewFolder = useCallback(() => {
    setCreatingFolder(false);
    setDraftFolderName('');
  }, []);

  const confirmNewFolder = useCallback(() => {
    const name = draftFolderName.trim();
    setCreatingFolder(false);
    setDraftFolderName('');
    if (!name) return;

    const path = activeDir ? `${activeDir}/${name}` : name;
    if (collectAllPaths(tree).includes(path)) return;

    setTree((prev) => insertNode(prev, activeDir, { name, path, kind: 'directory', children: [] }));
    setExpanded((prev) => new Set(prev).add(path));
    if (activeDir) setExpanded((prev) => new Set(prev).add(activeDir));
    pushLog(`created folder "${path}"`, 'muted');
  }, [draftFolderName, pushLog, activeDir, tree]);

  // --- Open Folder: native picker first, fallback to webkitdirectory input ---
  const handleOpenFolder = useCallback(async () => {
    if (typeof window !== 'undefined' && 'showDirectoryPicker' in window) {
      try {
        const handle = await (window as any).showDirectoryPicker();
        const root = await treeFromDirectoryHandle(handle);
        setTree([root]);
        setExpanded(new Set([root.path]));
        setActiveDir(null);
        const first = findFirstFile(root);
        if (first) await openNode(first);
        pushLog(`opened folder "${root.name}"`, 'muted');
      } catch {
        /* user cancelled the picker — no-op */
      }
      return;
    }
    folderInputRef.current?.click();
  }, [openNode, pushLog]);

  const handleFolderInputChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const root = treeFromFileList(e.target.files);
    setTree([root]);
    setExpanded(new Set([root.path]));
    setActiveDir(null);
    const first = findFirstFile(root);
    if (first) await openNode(first);
    pushLog(`opened folder "${root.name}"`, 'muted');
    e.target.value = '';
  }, [openNode, pushLog]);

  const handleFileInputChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const picked = Array.from(e.target.files);
    const newNodes: FileNode[] = picked.map((file) => ({ name: file.name, path: file.name, kind: 'file', file }));
    setTree((prev) => {
      const existingPaths = new Set(prev.map((n) => n.path));
      return [...prev, ...newNodes.filter((n) => !existingPaths.has(n.path))];
    });
    for (const node of newNodes) await openNode(node);
    e.target.value = '';
  }, [openNode]);

  // --- console panel resize (drag the top border, VS Code-style) ---
  const handleConsoleDragStart = useCallback((e: React.MouseEvent) => {
    consoleDragRef.current = { startY: e.clientY, startHeight: consoleHeight };
    const handleMove = (ev: MouseEvent) => {
      if (!consoleDragRef.current) return;
      const delta = consoleDragRef.current.startY - ev.clientY;
      const next = Math.min(560, Math.max(120, consoleDragRef.current.startHeight + delta));
      setConsoleHeight(next);
    };
    const handleUp = () => {
      consoleDragRef.current = null;
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  }, [consoleHeight]);

  // --- Get Score: real analysis via the Monad backend ---
  const handleGetScore = useCallback(async () => {
    if (status === 'verifying' || !activePath) return;
    const code = contents[activePath] ?? '';
    const fileName = activePath.split('/').pop() || activePath;
    setStatus('verifying');
    setDeployPanelOpen(false);
    pushLog(`> analyze ${activePath}`, 'default');
    pushLog('sending to Monad analyzer…', 'muted');

    try {
      const result = await analyzeContractOnMonad(code, fileName);

      saveAnalysisRecord({ path: activePath, analyzedAt: Date.now(), result });
      setLastAnalysis({ path: activePath, result });
      setReportOpen(true);
      setConsoleTab(result.portability.issues.length > 0 ? 'problems' : 'console');

      if (result.verdict === 'NOT_READY') {
        setStatus('error');
        setDeployPanelOpen(false);
        pushLog('analysis complete — issues found, see dashboard', 'error');
      } else if (result.verdict === 'CAUTION') {
        setStatus('caution');
        setDeployPanelOpen(true);
        const { definiteConflicts } = result.parallelization;
        pushLog(
          `analysis complete — ${definiteConflicts} definite storage conflict(s), contract will run but won't parallelize`,
          'error'
        );
      } else {
        setStatus('success');
        setDeployPanelOpen(true);
        pushLog('analysis complete — see dashboard for results', 'success');
      }
    } catch (err) {
      setStatus('error');
      const message = err instanceof MonadApiError ? err.message : 'analysis failed — could not reach the analyzer';
      pushLog(message, 'error');
    }
  }, [status, activePath, contents, pushLog]);

  const statusConfig: Record<VerifyStatus, { label: string; className: string; icon: React.ReactNode }> = {
    idle: { label: 'Get Score', className: 'bg-[#e3b341] text-[#1a1503] hover:bg-[#f0c05a]', icon: <IconAnalyze /> },
    verifying: { label: 'Scoring…', className: 'bg-[#1c2128] text-[#e3b341] cursor-wait', icon: <IconSpinner /> },
    success: { label: 'Scored', className: 'bg-[#1c2128] text-[#3fb950]', icon: <IconCheck /> },
    caution: { label: 'Scored — caution', className: 'bg-[#1c2128] text-[#e3b341]', icon: <IconCheck /> },
    error: { label: 'Needs fixes — retry', className: 'bg-[#1c2128] text-[#f85149]', icon: <IconX /> },
  };
  const btn = statusConfig[status];
  const activeCode = contents[activePath] ?? '';

  return (
    <main className={`${jetbrainsMono.className} h-screen w-screen flex flex-col bg-[#0a0c10] text-[#d7dce1] text-[13px]`}>
      {/* hidden inputs */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        hidden
        // @ts-expect-error non-standard attributes used for directory selection fallback
        webkitdirectory=""
        directory=""
        onChange={handleFolderInputChange}
      />
      <input ref={fileInputRef} type="file" multiple hidden onChange={handleFileInputChange} />

      {/* top bar */}
      <header className="h-11 shrink-0 flex items-center justify-between px-3 border-b border-[#1e222a] bg-[#12151b]">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5 mr-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f85149]/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#e3b341]/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#3fb950]/70" />
          </div>
          <Link href="/" className="text-[#6b7280] hover:text-[#d7dce1]">paraproof</Link>
          <span className="text-[#3a3f47]">/</span>
          <span className="text-[#d7dce1]">{activePath || 'no file open'}</span>
        </div>

        <div className="flex items-center gap-2">
          {isConnected && address && (
            <Link
              href="/dashboard"
              title="View dashboard"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] border border-[#1e222a] bg-[#1c2128] text-[#8b93a1] hover:text-[#d7dce1] hover:border-[#2b3038] transition-colors"
            >
              <IconDashboard />
              Dashboard
            </Link>
          )}
          {isConnected && address ? (
            <button
              onClick={() => openAccountModal?.()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] border border-[#1e3a24] bg-[#0f1a12] text-[#3fb950] hover:border-[#2b5030] transition-colors"
            >
              <IconWallet />
              {balance ? `${Number(balance.formatted).toFixed(2)} ${balance.symbol}` : '…'}
              <span className="text-[#2b5030]">·</span>
              {truncate(address)}
            </button>
          ) : (
            <button
              onClick={() => openConnectModal?.()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] border border-[#1e222a] bg-[#1c2128] text-[#8b93a1] hover:text-[#d7dce1] hover:border-[#2b3038] transition-colors"
            >
              <IconWallet />
              Connect Wallet
            </button>
          )}

          <button
            onClick={handleGetScore}
            disabled={status === 'verifying' || !activePath}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors disabled:opacity-40 ${btn.className}`}
          >
            {btn.icon}
            {btn.label}
          </button>
        </div>
      </header>

      {/* body: sidebar + editor/console + deploy panel */}
      <div className="flex-1 flex min-h-0">
        {/* sidebar */}
        <aside className="w-56 shrink-0 border-r border-[#1e222a] bg-[#0d1015] py-2 px-1.5 flex flex-col">
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-[10px] tracking-wider text-[#565d68] uppercase">Explorer</span>
            <div className="flex items-center gap-1 text-[#8b93a1]">
              <button onClick={startNewFile} title="New File" className="p-1 rounded hover:bg-[#1c2128] hover:text-[#d7dce1]">
                <IconNewFile />
              </button>
              <button onClick={startNewFolder} title="New Folder" className="p-1 rounded hover:bg-[#1c2128] hover:text-[#d7dce1]">
                <IconNewFolder />
              </button>
              <button onClick={handleOpenFolder} title="Open Folder" className="p-1 rounded hover:bg-[#1c2128] hover:text-[#d7dce1]">
                <IconFolderPlus />
              </button>
              <button onClick={() => fileInputRef.current?.click()} title="Open File" className="p-1 rounded hover:bg-[#1c2128] hover:text-[#d7dce1]">
                <IconFilePlus />
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-y-auto"
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
            onDrop={(e) => {
              e.preventDefault();
              const sourcePath = e.dataTransfer.getData(DRAG_MIME);
              if (sourcePath) handleMoveNode(sourcePath, null);
            }}
          >
            {(creatingFile || creatingFolder) && activeDir && (
              <div className="px-2 pt-1 text-[10px] text-[#565d68] truncate">in {activeDir}/</div>
            )}
            {creatingFile && (
              <div className="flex items-center gap-1.5 py-1 pr-2" style={{ paddingLeft: 8 }}>
                <span className="w-4 text-[10px] font-bold text-[#6b7280]">·</span>
                <input
                  ref={newFileInputRef}
                  autoFocus
                  value={draftFileName}
                  onChange={(e) => setDraftFileName(e.target.value)}
                  onBlur={confirmNewFile}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.currentTarget.blur(); }
                    else if (e.key === 'Escape') { cancelNewFile(); }
                  }}
                  placeholder="filename.sol"
                  className="flex-1 min-w-0 bg-transparent border-b border-[#3b82f6] outline-none text-[#d7dce1] text-[13px] py-0.5"
                />
              </div>
            )}
            {creatingFolder && (
              <div className="flex items-center gap-1.5 py-1 pr-2" style={{ paddingLeft: 8 }}>
                <span className="w-3 text-[10px] text-[#565d68]">▸</span>
                <input
                  ref={newFolderInputRef}
                  autoFocus
                  value={draftFolderName}
                  onChange={(e) => setDraftFolderName(e.target.value)}
                  onBlur={confirmNewFolder}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.currentTarget.blur(); }
                    else if (e.key === 'Escape') { cancelNewFolder(); }
                  }}
                  placeholder="folder name"
                  className="flex-1 min-w-0 bg-transparent border-b border-[#3b82f6] outline-none text-[#d7dce1] text-[13px] py-0.5"
                />
              </div>
            )}
            <FileTree
              nodes={tree}
              activePath={activePath}
              expanded={expanded}
              dirty={dirty}
              activeDirPath={activeDir}
              onToggle={toggleExpand}
              onSelect={openNode}
              onDelete={handleDeleteNode}
              onMove={handleMoveNode}
              onRename={handleRenameNode}
            />
          </div>
        </aside>

        {/* editor + console */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* tab bar */}
          {tabs.length > 0 && (
            <div className="flex shrink-0 bg-[#0d1015] border-b border-[#1e222a] overflow-x-auto">
              {tabs.map((path) => {
                const name = path.split('/').pop();
                const isActive = path === activePath;
                return (
                  <div
                    key={path}
                    onClick={() => setActivePath(path)}
                    className={`flex items-center gap-2 px-3 py-1.5 text-[12px] border-r border-[#1e222a] cursor-pointer shrink-0 ${
                      isActive ? 'bg-[#0a0c10] text-[#d7dce1]' : 'text-[#6b7280] hover:text-[#d7dce1]'
                    }`}
                  >
                    <span className="truncate max-w-[140px]">{name}</span>
                    {dirty.has(path) ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#d7dce1] shrink-0" />
                    ) : (
                      <button onClick={(e) => closeTab(path, e)} className="text-[#565d68] hover:text-[#d7dce1] leading-none">
                        <IconX />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex-1 min-h-0">
            {activePath ? (
              <CodeEditor
                path={activePath}
                value={activeCode}
                language={languageFor(activePath)}
                onChange={(v) => setContents((prev) => ({ ...prev, [activePath]: v ?? '' }))}
                onCursorChange={(line, column) => setCursor({ line, column })}
                focusToken={focusToken}
                markers={codeMarkers}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-[#565d68] text-sm">
                no file open — pick something from the explorer
              </div>
            )}
          </div>

          {/* console resize handle */}
          <div
            onMouseDown={handleConsoleDragStart}
            title="Drag to resize"
            className="h-[3px] shrink-0 cursor-row-resize bg-[#1e222a] hover:bg-[#836ef9] active:bg-[#836ef9] transition-colors"
          />

          {/* console */}
          <div style={{ height: consoleHeight }} className="shrink-0 bg-[#0d1015] flex flex-col">
            <div className="flex items-center gap-1 px-2 pt-1.5 shrink-0 border-b border-[#1e222a]">
              <button
                onClick={() => setConsoleTab('console')}
                className={`px-2 py-1 text-[10px] tracking-wider uppercase border-b-2 transition-colors ${
                  consoleTab === 'console' ? 'text-[#d7dce1] border-[#836ef9]' : 'text-[#565d68] border-transparent hover:text-[#8b93a1]'
                }`}
              >
                Console
              </button>
              <button
                onClick={() => setConsoleTab('problems')}
                className={`flex items-center gap-1.5 px-2 py-1 text-[10px] tracking-wider uppercase border-b-2 transition-colors ${
                  consoleTab === 'problems' ? 'text-[#d7dce1] border-[#836ef9]' : 'text-[#565d68] border-transparent hover:text-[#8b93a1]'
                }`}
              >
                Problems
                {lastAnalysis && lastAnalysis.result.portability.errors + lastAnalysis.result.portability.warnings > 0 && (
                  <span
                    className={`px-1.5 rounded-full text-[9px] normal-case tracking-normal ${
                      lastAnalysis.result.portability.errors > 0 ? 'bg-[#4a1c1f] text-[#f85149]' : 'bg-[#3a3212] text-[#e3b341]'
                    }`}
                  >
                    {lastAnalysis.result.portability.errors + lastAnalysis.result.portability.warnings}
                  </span>
                )}
              </button>

              {/* moved out of the Problems <button> — a <button> can't be nested inside another <button> */}
              {lastAnalysis && (
                <button
                  onClick={() => setReportOpen(true)}
                  className="ml-auto mr-2 text-[10px] text-[#836ef9] hover:underline"
                >
                  View full report
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-2">
              {consoleTab === 'console' ? (
                logs.map((l) => (
                  <div
                    key={l.id}
                    className={
                      l.tone === 'success' ? 'text-[#3fb950]' :
                      l.tone === 'error' ? 'text-[#f85149]' :
                      l.tone === 'muted' ? 'text-[#565d68]' : 'text-[#d7dce1]'
                    }
                  >
                    {l.text}
                  </div>
                ))
              ) : lastAnalysis ? (
                <div className="space-y-2.5">
                  <div className="text-[11px] text-[#565d68]">
                    {lastAnalysis.result.portability.errors} error(s), {lastAnalysis.result.portability.warnings} warning(s) in {lastAnalysis.path}
                  </div>
                  {lastAnalysis.result.portability.issues.length === 0 ? (
                    <p className="text-[#565d68] text-[12px]">No problems detected.</p>
                  ) : (
                    lastAnalysis.result.portability.issues.map((f, i) => (
                      <div key={`${f.category}-${i}`} className="flex items-start gap-2 text-[12px]">
                        <span
                          className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                            f.severity === 'ERROR' ? 'bg-[#f85149]' : f.severity === 'WARNING' ? 'bg-[#e3b341]' : 'bg-[#6b7280]'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="text-[#d7dce1]">{f.category}</span>
                          {f.line != null && <span className="text-[#565d68]"> — line {f.line}</span>}
                          <div className="text-[#8b93a1]">{f.message}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <p className="text-[#565d68] text-[12px]">No problems yet — click &quot;Get Score&quot; to analyze this contract.</p>
              )}
            </div>
          </div>
        </div>

        {/* deploy panel — shows once verify passes */}
        {deployPanelOpen && (status === 'success' || status === 'caution') && lastAnalysis && (
          <DeployPanel
            entryPoint={activePath}
            sourceCode={activeCode}
            analysis={lastAnalysis.result}
            onLog={pushLog}
            onClose={() => setDeployPanelOpen(false)}
          />
        )}
      </div>

      {/* status bar */}
      <footer className="h-6 shrink-0 flex items-center justify-between px-3 bg-[#12151b] border-t border-[#1e222a] text-[11px] text-[#6b7280]">
        <div className="flex items-center gap-3">
          <span>{languageFor(activePath || '')}</span>
          <span>Ln {cursor.line}, Col {cursor.column}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${
            status === 'success' ? 'bg-[#3fb950]' :
            status === 'caution' ? 'bg-[#e3b341]' :
            status === 'error' ? 'bg-[#f85149]' :
            status === 'verifying' ? 'bg-[#e3b341] animate-pulse' : 'bg-[#3a3f47]'
          }`} />
          <span>
            {status === 'idle' && 'ready'}
            {status === 'verifying' && 'verifying…'}
            {status === 'success' && 'verified'}
            {status === 'caution' && 'verified — caution'}
            {status === 'error' && 'verification failed'}
          </span>
        </div>
      </footer>

      {reportOpen && lastAnalysis && (
        <AnalysisReportModal
          path={lastAnalysis.path}
          result={lastAnalysis.result}
          onClose={() => setReportOpen(false)}
          onDeploy={() => {
            setReportOpen(false);
            setDeployPanelOpen(true);
          }}
        />
      )}
    </main>
  );
}