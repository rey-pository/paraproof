// lib/registerSolidity.ts
import type { Monaco } from '@monaco-editor/react';

export function registerSolidity(monaco: Monaco) {
  // cek biar gak double-register kalau editor di-mount ulang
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
        [/[a-zA-Z_$][\w$]*/, {
          cases: {
            '@keywords': 'keyword',
            '@typeKeywords': 'type',
            '@default': 'identifier',
          },
        }],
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

  // opsional: basic auto-closing brackets & comment config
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
}