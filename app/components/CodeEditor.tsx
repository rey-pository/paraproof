'use client';

import React, { useEffect, useRef } from 'react';
import Editor, { BeforeMount, Monaco, OnMount } from '@monaco-editor/react';
import type { editor as MonacoEditorNS, Position as MonacoPosition } from 'monaco-editor';

export interface CodeMarker {
  line: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

interface CodeEditorProps {
  path: string;
  value: string;
  language: string;
  onChange: (value: string | undefined) => void;
  onCursorChange?: (line: number, column: number) => void;
  /** bump this to programmatically focus the editor (e.g. right after creating a new file) */
  focusToken?: number;
  /** squiggly-underline markers to show for the current file (e.g. from static analysis) */
  markers?: CodeMarker[];
}

interface CompletionEntry {
  label: string;
  kind: 'keyword' | 'type' | 'global';
  detail: string;
  documentation: string;
  insertText?: string;
}

const SOLIDITY_COMPLETIONS: CompletionEntry[] = [
  { label: 'pragma', kind: 'keyword', detail: 'directive', documentation: 'Specifies the compiler version to use.' },
  { label: 'contract', kind: 'keyword', detail: 'declaration', documentation: 'Declares a new contract.' },
  { label: 'interface', kind: 'keyword', detail: 'declaration', documentation: 'Declares a contract interface (no implementation).' },
  { label: 'library', kind: 'keyword', detail: 'declaration', documentation: 'Declares a reusable library of functions.' },
  { label: 'function', kind: 'keyword', detail: 'declaration', documentation: 'Declares a function.' },
  { label: 'modifier', kind: 'keyword', detail: 'declaration', documentation: 'Declares a reusable function modifier.' },
  { label: 'event', kind: 'keyword', detail: 'declaration', documentation: 'Declares an event that can be emitted and logged.' },
  { label: 'struct', kind: 'keyword', detail: 'declaration', documentation: 'Declares a custom data structure.' },
  { label: 'enum', kind: 'keyword', detail: 'declaration', documentation: 'Declares an enumerated type.' },
  {
    label: 'mapping', kind: 'keyword', detail: 'type',
    documentation: 'Key-value storage mapping, e.g. mapping(address => uint256).',
    insertText: 'mapping(${1:address} => ${2:uint256}) ${3:public} ${4:name};',
  },
  { label: 'public', kind: 'keyword', detail: 'visibility', documentation: 'Visible externally and internally; auto-generates a getter for state variables.' },
  { label: 'private', kind: 'keyword', detail: 'visibility', documentation: 'Only visible within the declaring contract.' },
  { label: 'internal', kind: 'keyword', detail: 'visibility', documentation: 'Visible within the declaring contract and derived contracts.' },
  { label: 'external', kind: 'keyword', detail: 'visibility', documentation: 'Only callable from outside the contract.' },
  { label: 'view', kind: 'keyword', detail: 'mutability', documentation: 'Promises not to modify state.' },
  { label: 'pure', kind: 'keyword', detail: 'mutability', documentation: 'Promises not to read or modify state.' },
  { label: 'payable', kind: 'keyword', detail: 'mutability', documentation: 'Allows the function to receive Ether.' },
  { label: 'returns', kind: 'keyword', detail: 'declaration', documentation: 'Declares the return type(s) of a function.' },
  {
    label: 'require', kind: 'keyword', detail: 'function',
    documentation: 'Reverts the transaction if the condition is false.',
    insertText: 'require(${1:condition}, "${2:message}");',
  },
  { label: 'revert', kind: 'keyword', detail: 'function', documentation: 'Aborts execution and reverts state changes.' },
  { label: 'assert', kind: 'keyword', detail: 'function', documentation: 'Checks for internal errors — should never fail in correct code.' },
  { label: 'emit', kind: 'keyword', detail: 'statement', documentation: 'Emits an event to the transaction log.' },
  { label: 'memory', kind: 'keyword', detail: 'data location', documentation: 'Temporary data location, erased between external calls.' },
  { label: 'storage', kind: 'keyword', detail: 'data location', documentation: 'Persistent data location on-chain.' },
  { label: 'calldata', kind: 'keyword', detail: 'data location', documentation: 'Read-only, non-persistent data location for external function args.' },
  { label: 'override', kind: 'keyword', detail: 'modifier', documentation: "Marks a function as overriding a base contract's implementation." },
  { label: 'virtual', kind: 'keyword', detail: 'modifier', documentation: 'Allows a function to be overridden in derived contracts.' },
  { label: 'constructor', kind: 'keyword', detail: 'declaration', documentation: 'Special function run once at deployment.' },
  { label: 'using', kind: 'keyword', detail: 'directive', documentation: 'Attaches library functions to a type, e.g. using SafeMath for uint256.' },
  { label: 'import', kind: 'keyword', detail: 'directive', documentation: 'Imports another Solidity file.' },
  { label: 'is', kind: 'keyword', detail: 'inheritance', documentation: 'Declares that a contract inherits from another.' },
  { label: 'address', kind: 'type', detail: 'type', documentation: '20-byte address. `address payable` can receive Ether.' },
  { label: 'bool', kind: 'type', detail: 'type', documentation: 'Boolean, true or false.' },
  { label: 'string', kind: 'type', detail: 'type', documentation: 'Dynamically-sized UTF-8 string.' },
  { label: 'bytes', kind: 'type', detail: 'type', documentation: 'Dynamically-sized byte array.' },
  { label: 'uint256', kind: 'type', detail: 'type', documentation: 'Unsigned 256-bit integer (alias: uint).' },
  { label: 'int256', kind: 'type', detail: 'type', documentation: 'Signed 256-bit integer (alias: int).' },
  { label: 'msg.sender', kind: 'global', detail: 'global', documentation: 'Address that called the current function.' },
  { label: 'msg.value', kind: 'global', detail: 'global', documentation: 'Amount of wei sent with the call.' },
  { label: 'msg.data', kind: 'global', detail: 'global', documentation: 'Complete calldata of the current call.' },
  { label: 'block.timestamp', kind: 'global', detail: 'global', documentation: 'Current block timestamp (seconds since epoch).' },
  { label: 'block.number', kind: 'global', detail: 'global', documentation: 'Current block number.' },
  { label: 'tx.origin', kind: 'global', detail: 'global', documentation: 'Original external account that initiated the transaction. Avoid using for authorization.' },
];

const HOVER_DOCS: Record<string, string> = {
  ...Object.fromEntries(
    SOLIDITY_COMPLETIONS.filter((c) => !c.label.includes('.')).map((c) => [c.label, c.documentation])
  ),
  msg: 'Global variable exposing details about the current call (msg.sender, msg.value, msg.data).',
  sender: 'As in msg.sender — the address that called the current function.',
  value: 'As in msg.value — the amount of wei sent with the call.',
  block: 'Global variable exposing details about the current block (block.timestamp, block.number, ...).',
  timestamp: 'As in block.timestamp — current block timestamp in seconds.',
  number: 'As in block.number — the current block number.',
  tx: 'Global variable exposing details about the transaction (tx.origin, tx.gasprice).',
  origin: 'As in tx.origin — the original external account that initiated the transaction. Avoid for authorization checks.',
};

const handleEditorWillMount: BeforeMount = (monaco) => {
  if (monaco.languages.getLanguages().some((l: { id: string }) => l.id === 'solidity')) return;

  monaco.languages.register({ id: 'solidity' });
  monaco.languages.setMonarchTokensProvider('solidity', {
    keywords: [
      'pragma', 'solidity', 'contract', 'interface', 'library', 'function',
      'modifier', 'event', 'struct', 'enum', 'mapping', 'public', 'private',
      'internal', 'external', 'view', 'pure', 'payable', 'returns', 'return',
      'if', 'else', 'for', 'while', 'do', 'break', 'continue', 'import',
      'is', 'constructor', 'emit', 'require', 'revert', 'assert', 'new',
      'delete', 'using', 'memory', 'storage', 'calldata', 'override', 'virtual',
      'abstract', 'indexed', 'anonymous', 'true', 'false',
    ],
    typeKeywords: [
      'address', 'bool', 'string', 'bytes', 'uint', 'int',
      'uint8', 'uint16', 'uint32', 'uint64', 'uint128', 'uint256',
      'int8', 'int16', 'int32', 'int64', 'int128', 'int256',
      'bytes1', 'bytes32',
    ],
    operators: ['=', '>', '<', '!', '~', '?', ':', '==', '<=', '>=', '!=',
      '&&', '||', '++', '--', '+', '-', '*', '/', '&', '|', '^', '%'],
    symbols: /[=><!~?:&|+\-*\/\^%]+/,
    tokenizer: {
      root: [
        [/[a-zA-Z_$][\w$]*/, { cases: { '@keywords': 'keyword', '@typeKeywords': 'type', '@default': 'identifier' } }],
        { include: '@whitespace' },
        [/[{}()\[\]]/, '@brackets'],
        [/@symbols/, { cases: { '@operators': 'operator', '@default': '' } }],
        [/\d+/, 'number'],
        [/"([^"\\]|\\.)*$/, 'string.invalid'],
        [/"/, { token: 'string.quote', bracket: '@open', next: '@string' }],
      ],
      whitespace: [
        [/[ \t\r\n]+/, 'white'],
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
      ],
      comment: [
        [/[^\/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[\/*]/, 'comment'],
      ],
      string: [
        [/[^\\"]+/, 'string'],
        [/\\./, 'string.escape'],
        [/"/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
      ],
    },
  });
  monaco.languages.setLanguageConfiguration('solidity', {
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    brackets: [['{', '}'], ['[', ']'], ['(', ')']],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
    ],
  });

  const completionKindMap = {
    keyword: monaco.languages.CompletionItemKind.Keyword,
    type: monaco.languages.CompletionItemKind.Class,
    global: monaco.languages.CompletionItemKind.Property,
  } as const;

  monaco.languages.registerCompletionItemProvider('solidity', {
    triggerCharacters: ['.'],
    provideCompletionItems: (model: MonacoEditorNS.ITextModel, position: MonacoPosition) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions = SOLIDITY_COMPLETIONS.map((item) => ({
        label: item.label,
        kind: completionKindMap[item.kind],
        detail: item.detail,
        documentation: item.documentation,
        insertText: item.insertText ?? item.label,
        insertTextRules: item.insertText?.includes('${')
          ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
          : undefined,
        range,
      }));
      return { suggestions };
    },
  });

  monaco.languages.registerHoverProvider('solidity', {
    provideHover: (model: MonacoEditorNS.ITextModel, position: MonacoPosition) => {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const doc = HOVER_DOCS[word.word];
      if (!doc) return null;
      return {
        range: new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn),
        contents: [{ value: `**${word.word}**` }, { value: doc }],
      };
    },
  });
};

export default function CodeEditor({ path, value, language, onChange, onCursorChange, focusToken, markers = [] }: CodeEditorProps) {
  const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.onDidChangeCursorPosition((e) => {
      onCursorChange?.(e.position.lineNumber, e.position.column);
    });
  };

  useEffect(() => {
    if (!focusToken) return;
    editorRef.current?.focus();
  }, [focusToken]);

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor?.getModel();
    if (!editor || !monaco || !model) return;

    const severityMap = {
      error: monaco.MarkerSeverity.Error,
      warning: monaco.MarkerSeverity.Warning,
      info: monaco.MarkerSeverity.Info,
    } as const;

    const mapped = markers.map((m) => {
      const lineNumber = Math.min(Math.max(1, m.line), model.getLineCount());
      return {
        severity: severityMap[m.severity],
        message: m.message,
        startLineNumber: lineNumber,
        startColumn: 1,
        endLineNumber: lineNumber,
        endColumn: model.getLineMaxColumn(lineNumber),
      };
    });

    monaco.editor.setModelMarkers(model, 'paraproof-analysis', mapped);
  }, [markers, path]);

  return (
    <Editor
      height="100%"
      path={path}
      language={language}
      value={value}
      beforeMount={handleEditorWillMount}
      onMount={handleMount}
      onChange={(v) => onChange(v)}
      theme="vs-dark"
      options={{
        minimap: { enabled: false },
        fontSize: 14,
        fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, monospace",
        lineNumbers: 'on',
        roundedSelection: false,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 16 },
      }}
    />
  );
}