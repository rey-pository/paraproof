export interface FileNode {
  name: string;
  path: string;
  kind: 'file' | 'directory';
  children?: FileNode[];
  file?: File;          // fallback (webkitdirectory / <input type="file">)
  handle?: any;         // FileSystemFileHandle (File System Access API)
}

export function extOf(name: string) {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i + 1).toLowerCase();
}

export function languageFor(path: string): string {
  switch (extOf(path)) {
    case 'sol': return 'solidity';
    case 'ts': case 'tsx': return 'typescript';
    case 'js': case 'jsx': return 'javascript';
    case 'json': return 'json';
    case 'md': return 'markdown';
    case 'css': return 'css';
    case 'html': return 'html';
    case 'yml': case 'yaml': return 'yaml';
    default: return 'plaintext';
  }
}

export function fileIconMeta(name: string): { label: string; className: string } {
  switch (extOf(name)) {
    case 'sol': return { label: '◆', className: 'text-[#e3b341]' };
    case 'ts': case 'tsx': return { label: 'TS', className: 'text-[#3b82f6]' };
    case 'js': case 'jsx': return { label: 'JS', className: 'text-[#eab308]' };
    case 'json': return { label: '{}', className: 'text-[#9ca3af]' };
    case 'md': return { label: 'M↓', className: 'text-[#9ca3af]' };
    default: return { label: '·', className: 'text-[#6b7280]' };
  }
}

function sortChildren(node: FileNode) {
  if (!node.children) return;
  node.children.sort((a, b) =>
    a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'directory' ? -1 : 1
  );
  node.children.forEach(sortChildren);
}

/** Build a tree from <input webkitdirectory> FileList (files carry webkitRelativePath) */
export function treeFromFileList(fileList: FileList): FileNode {
  const rootChildren: FileNode[] = [];
  const dirIndex = new Map<string, FileNode>();

  Array.from(fileList).forEach((file) => {
    const relPath = (file as any).webkitRelativePath || file.name;
    const parts = relPath.split('/');
    let currentChildren = rootChildren;
    let currentPath = '';

    parts.forEach((part: string, idx: number) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLast = idx === parts.length - 1;

      if (isLast) {
        currentChildren.push({ name: part, path: currentPath, kind: 'file', file });
        return;
      }
      let dir = dirIndex.get(currentPath);
      if (!dir) {
        dir = { name: part, path: currentPath, kind: 'directory', children: [] };
        dirIndex.set(currentPath, dir);
        currentChildren.push(dir);
      }
      currentChildren = dir.children!;
    });
  });

  const rootName = (fileList[0] as any)?.webkitRelativePath?.split('/')[0] ?? 'folder';
  const root: FileNode = { name: rootName, path: rootName, kind: 'directory', children: rootChildren };
  sortChildren(root);
  return root;
}

/** Build a tree from a FileSystemDirectoryHandle (native folder picker) */
export async function treeFromDirectoryHandle(handle: any, parentPath = ''): Promise<FileNode> {
  const path = parentPath ? `${parentPath}/${handle.name}` : handle.name;
  const children: FileNode[] = [];

  for await (const [name, entry] of handle.entries()) {
    if (entry.kind === 'file') {
      children.push({ name, path: `${path}/${name}`, kind: 'file', handle: entry });
    } else {
      children.push(await treeFromDirectoryHandle(entry, path));
    }
  }

  const node: FileNode = { name: handle.name, path, kind: 'directory', children };
  sortChildren(node);
  return node;
}

export async function readFileNode(node: FileNode): Promise<string> {
  if (node.handle) return (await node.handle.getFile()).text();
  if (node.file) return node.file.text();
  return '';
}

export function findFirstFile(node: FileNode): FileNode | null {
  if (node.kind === 'file') return node;
  for (const child of node.children ?? []) {
    const found = findFirstFile(child);
    if (found) return found;
  }
  return null;
}

/** Remove the node at `path` from a tree, searching recursively through children */
export function removeNode(nodes: FileNode[], path: string): FileNode[] {
  return nodes
    .filter((n) => n.path !== path)
    .map((n) => (n.children ? { ...n, children: removeNode(n.children, path) } : n));
}

/** All file paths contained in a node — itself if it's a file, or every file under it if a directory */
export function collectFilePaths(node: FileNode): string[] {
  if (node.kind === 'file') return [node.path];
  return (node.children ?? []).flatMap(collectFilePaths);
}

/** Every path (files and directories) present anywhere in the tree */
export function collectAllPaths(nodes: FileNode[]): string[] {
  return nodes.flatMap((n) => [n.path, ...(n.children ? collectAllPaths(n.children) : [])]);
}

/** Insert `newNode` as a child of the directory at `parentPath` (or at the root when `parentPath` is null) */
export function insertNode(nodes: FileNode[], parentPath: string | null, newNode: FileNode): FileNode[] {
  if (!parentPath) return [...nodes, newNode];
  return nodes.map((n) => {
    if (n.path === parentPath && n.kind === 'directory') {
      return { ...n, children: [...(n.children ?? []), newNode] };
    }
    if (n.children) {
      return { ...n, children: insertNode(n.children, parentPath, newNode) };
    }
    return n;
  });
}

/** Find the node at an exact path, searching recursively through children */
export function findNode(nodes: FileNode[], path: string): FileNode | null {
  for (const n of nodes) {
    if (n.path === path) return n;
    if (n.children) {
      const found = findNode(n.children, path);
      if (found) return found;
    }
  }
  return null;
}

function withRewrittenPath(node: FileNode, newPath: string): FileNode {
  return {
    ...node,
    path: newPath,
    children: node.children?.map((c) => withRewrittenPath(c, `${newPath}/${c.name}`)),
  };
}

/**
 * Move the node at `sourcePath` to be a child of the directory at `targetDirPath`
 * (or the root when `targetDirPath` is null). Returns the updated tree plus a map of
 * every old path -> new path for the moved node and its descendants, so callers can
 * remap other path-keyed state (open tabs, editor contents, expanded set, ...).
 * Returns null for no-op / illegal moves (into itself, into its own descendant,
 * dropping onto its current parent, or a name clash at the destination).
 */
export function moveNode(
  nodes: FileNode[],
  sourcePath: string,
  targetDirPath: string | null
): { tree: FileNode[]; pathMap: Map<string, string> } | null {
  const source = findNode(nodes, sourcePath);
  if (!source) return null;

  if (targetDirPath === sourcePath) return null;
  if (targetDirPath && targetDirPath.startsWith(`${sourcePath}/`)) return null;

  const currentParent = sourcePath.includes('/') ? sourcePath.slice(0, sourcePath.lastIndexOf('/')) : null;
  if (currentParent === targetDirPath) return null;

  const newPath = targetDirPath ? `${targetDirPath}/${source.name}` : source.name;
  const withoutSource = removeNode(nodes, sourcePath);
  if (collectAllPaths(withoutSource).includes(newPath)) return null;

  const rewritten = withRewrittenPath(source, newPath);
  const tree = insertNode(withoutSource, targetDirPath, rewritten);

  const oldPaths = [source.path, ...(source.children ? collectAllPaths(source.children) : [])];
  const newPaths = [rewritten.path, ...(rewritten.children ? collectAllPaths(rewritten.children) : [])];
  const pathMap = new Map(oldPaths.map((old, i) => [old, newPaths[i]]));

  return { tree, pathMap };
}

/**
 * Rename the node at `path` to `newName`, keeping it in the same parent directory.
 * Returns the same { tree, pathMap } shape as `moveNode` (null for a no-op rename or
 * a name clash with an existing sibling).
 */
export function renameNode(
  nodes: FileNode[],
  path: string,
  newName: string
): { tree: FileNode[]; pathMap: Map<string, string> } | null {
  const source = findNode(nodes, path);
  if (!source || newName === source.name) return null;

  const parentPath = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : null;
  const newPath = parentPath ? `${parentPath}/${newName}` : newName;

  const withoutSource = removeNode(nodes, path);
  if (collectAllPaths(withoutSource).includes(newPath)) return null;

  const rewritten = withRewrittenPath({ ...source, name: newName }, newPath);
  const tree = insertNode(withoutSource, parentPath, rewritten);

  const oldPaths = [source.path, ...(source.children ? collectAllPaths(source.children) : [])];
  const newPaths = [rewritten.path, ...(rewritten.children ? collectAllPaths(rewritten.children) : [])];
  const pathMap = new Map(oldPaths.map((old, i) => [old, newPaths[i]]));

  return { tree, pathMap };
}