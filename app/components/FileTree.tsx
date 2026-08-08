'use client';

import React, { useState } from 'react';
import type { FileNode } from '../lib/fileTree';
import { fileIconMeta } from '../lib/fileTree';

export const DRAG_MIME = 'application/x-paraproof-path';

interface FileTreeProps {
  nodes: FileNode[];
  depth?: number;
  activePath: string | null;
  expanded: Set<string>;
  dirty: Set<string>;
  activeDirPath?: string | null;
  onToggle: (path: string) => void;
  onSelect: (node: FileNode) => void;
  onDelete: (node: FileNode, e?: React.MouseEvent) => void;
  onMove: (sourcePath: string, targetDirPath: string | null) => void;
  onRename: (path: string, newName: string) => void;
}

function IconTrash() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
      <path d="M2.5 4.5h11M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M4.5 4.5v9a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1v-9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 7.5v4M9.5 7.5v4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function IconPencil() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
      <path d="M11 2.5l2.5 2.5-8 8-3 .5.5-3 8-8z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function FileTree({
  nodes, depth = 0, activePath, expanded, dirty, activeDirPath = null, onToggle, onSelect, onDelete, onMove, onRename,
}: FileTreeProps) {
  const [dragOverPath, setDragOverPath] = useState<string | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const commitRename = () => {
    if (renamingPath) onRename(renamingPath, renameValue);
    setRenamingPath(null);
  };

  return (
    <>
      {nodes.map((node) => {
        const isDir = node.kind === 'directory';
        const isOpen = expanded.has(node.path);
        const isActive = node.path === activePath;
        const isCreateTarget = isDir && node.path === activeDirPath;
        const isDropTarget = isDir && node.path === dragOverPath;
        const isRenaming = renamingPath === node.path;
        const meta = !isDir ? fileIconMeta(node.name) : null;

        return (
          <div key={node.path}>
            <div
              onClick={() => !isRenaming && (isDir ? onToggle(node.path) : onSelect(node))}
              draggable={!isRenaming}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData(DRAG_MIME, node.path);
              }}
              onDragOver={(e) => {
                if (!isDir) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverPath !== node.path) setDragOverPath(node.path);
              }}
              onDragLeave={(e) => {
                if (!isDir) return;
                e.stopPropagation();
                setDragOverPath((prev) => (prev === node.path ? null : prev));
              }}
              onDrop={(e) => {
                if (!isDir) return;
                e.preventDefault();
                e.stopPropagation();
                setDragOverPath(null);
                const sourcePath = e.dataTransfer.getData(DRAG_MIME);
                if (sourcePath) onMove(sourcePath, node.path);
              }}
              style={{ paddingLeft: 8 + depth * 14 }}
              className={`group flex items-center gap-1.5 py-1 pr-2 rounded select-none truncate ${isRenaming ? '' : 'cursor-pointer'} ${
                isDropTarget ? 'bg-[#151a29] ring-1 ring-inset ring-[#836ef9] text-[#d7dce1]' :
                isActive ? 'bg-[#1c2128] text-[#d7dce1]' :
                isCreateTarget ? 'bg-[#151a29] text-[#d7dce1] ring-1 ring-inset ring-[#836ef9]/40' :
                'text-[#8b93a1] hover:bg-[#12151b] hover:text-[#d7dce1]'
              }`}
            >
              {isDir ? (
                <span className="w-3 text-[#565d68]">{isOpen ? '▾' : '▸'}</span>
              ) : (
                <span className={`w-4 text-[10px] font-bold ${meta!.className}`}>{meta!.label}</span>
              )}
              {isRenaming ? (
                <input
                  autoFocus
                  value={renameValue}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.currentTarget.blur(); }
                    else if (e.key === 'Escape') { setRenamingPath(null); }
                  }}
                  className="flex-1 min-w-0 bg-transparent border-b border-[#3b82f6] outline-none text-[#d7dce1] text-[13px]"
                />
              ) : (
                <span className="truncate">{node.name}</span>
              )}
              {!isRenaming && (
                <span className="ml-auto flex items-center gap-1 shrink-0">
                  {!isDir && dirty.has(node.path) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#d7dce1]" />
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); setRenamingPath(node.path); setRenameValue(node.name); }}
                    title={`Rename ${node.name}`}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[#565d68] hover:bg-[#1c2128] hover:text-[#d7dce1] transition-opacity"
                  >
                    <IconPencil />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(node, e); }}
                    title={`Delete ${node.name}`}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[#565d68] hover:bg-[#2b1416] hover:text-[#f85149] transition-opacity"
                  >
                    <IconTrash />
                  </button>
                </span>
              )}
            </div>
            {isDir && isOpen && node.children && (
              <FileTree
                nodes={node.children}
                depth={depth + 1}
                activePath={activePath}
                expanded={expanded}
                dirty={dirty}
                activeDirPath={activeDirPath}
                onToggle={onToggle}
                onSelect={onSelect}
                onDelete={onDelete}
                onMove={onMove}
                onRename={onRename}
              />
            )}
          </div>
        );
      })}
    </>
  );
}
