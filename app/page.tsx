import type { Metadata } from 'next';
import Link from 'next/link';
import { JetBrains_Mono } from 'next/font/google';
import Reveal from './components/Reveal';
import TiltCard from './components/TiltCard';
import TypingCode, { type CodeLine } from './components/TypingCode';

const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '700'] });

export const metadata: Metadata = {
  title: 'Paraproof — prove your Solidity, then ship it',
  description: 'Write, formally verify, and deploy Solidity contracts to Monad — with a Halmos + Z3 proof engine built into the IDE.',
};

function IconShield() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M12 2.5l7.5 3v6c0 5-3.2 8.7-7.5 10-4.3-1.3-7.5-5-7.5-10v-6l7.5-3z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8.5 12l2.4 2.4L15.5 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconEditor() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="4.5" width="18" height="15" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3 8.5h18" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8.5 12.5l-2 2 2 2M13 12.5l2 2-2 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconRocket() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M13.5 3.5c3 0 5.5 2.5 5.5 6-1.5 1-3 1.5-5.5 4-2.5-2.5-4-3-5.5-4 0-3.5 2.5-6 5.5-6z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="13.5" cy="9" r="1.3" stroke="currentColor" strokeWidth="1.3" />
      <path d="M9 15.5l-2.5 5M14.5 17l2.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
function IconWallet() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <rect x="2.5" y="6" width="19" height="13" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2.5 10h19" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="16.5" cy="14.5" r="1.3" fill="currentColor" />
    </svg>
  );
}
function IconArrowRight({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconCheck() {
  return <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M13.5 4.5l-6.4 7L2.5 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

const features = [
  {
    icon: IconShield,
    title: 'Formal verification, not just tests',
    body: 'Every contract runs through a Halmos + Z3 symbolic execution pipeline that explores all reachable states — catching reentrancy, overflow, and invariant breaks that unit tests miss.',
  },
  {
    icon: IconEditor,
    title: 'A real Solidity IDE',
    body: 'Monaco-powered editor with syntax highlighting, a full file explorer, multi-file projects, and native folder access — no context-switching to a separate editor.',
  },
  {
    icon: IconRocket,
    title: 'One-click deploy to Monad',
    body: 'Once a contract is proven safe, deploy straight to Monad Testnet from the same panel. No CLI, no separate scripts.',
  },
  {
    icon: IconWallet,
    title: 'Wallet-aware dashboard',
    body: 'Connect a wallet with RainbowKit and get a running history of every contract you’ve deployed — address, tx hash, and timestamp, all in one place.',
  },
];

const steps = [
  { n: '01', title: 'Write', body: 'Open a file or a whole folder. Edit Solidity with real syntax highlighting and inline diagnostics.' },
  { n: '02', title: 'Verify', body: 'Hit Verify — the proof engine checks your contract against a battery of symbolic execution properties.' },
  { n: '03', title: 'Deploy', body: 'Once verified, deploy to Monad Testnet in one click and track it forever in your dashboard.' },
];

const MOCK_CODE_LINES: CodeLine[] = [
  { no: 1, segments: [{ text: '// SPDX-License-Identifier: MIT', className: 'text-[#565d68]' }] },
  { no: 2, segments: [
    { text: 'pragma', className: 'text-[#9ca3af]' }, { text: ' ' },
    { text: 'solidity', className: 'text-[#e3b341]' }, { text: ' ^0.8.20;' },
  ] },
  { no: 3, segments: [] },
  { no: 4, segments: [
    { text: 'contract', className: 'text-[#9ca3af]' }, { text: ' ' },
    { text: 'Vault', className: 'text-[#e3b341]' }, { text: ' {' },
  ] },
  { no: 5, segments: [
    { text: '    ' },
    { text: 'mapping', className: 'text-[#9ca3af]' },
    { text: '(address => uint256) ' },
    { text: 'public', className: 'text-[#9ca3af]' },
    { text: ' balances;' },
  ] },
  { no: 6, segments: [] },
  { no: 7, segments: [
    { text: '    ' },
    { text: 'function', className: 'text-[#9ca3af]' },
    { text: ' withdraw(uint256 amt) ' },
    { text: 'external', className: 'text-[#9ca3af]' },
    { text: ' {' },
  ] },
  { no: 8, segments: [{ text: '      require(balances[msg.sender] >= amt);' }] },
  { no: 9, segments: [{ text: '      balances[msg.sender] -= amt;' }] },
  { no: 10, segments: [{ text: '   payable(msg.sender).transfer(amt);' }] },
  { no: 11, segments: [{ text: '  }' }] },
  { no: 12, segments: [{ text: ' }' }] },
];

export default function LandingPage() {
  return (
    <main className={`${jetbrainsMono.className} min-h-screen w-full bg-[#0a0c10] text-[#d7dce1]`}>
      {/* nav */}
      <header className="animate-fade-in-down sticky top-0 z-10 border-b border-[#1e222a] bg-[#0a0c10]/90 backdrop-blur">
        <div className="mx-auto max-w-6xl flex items-center justify-between px-6 h-14">
          <div className="flex items-center gap-2 text-[13px]">
            <span className="font-medium text-[#d7dce1]">paraproof</span>
          </div>
          <nav className="hidden sm:flex items-center gap-6 text-[12px] text-[#8b93a1]">
            <a href="#features" className="hover:text-[#d7dce1] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[#d7dce1] transition-colors">How it works</a>
          </nav>
          <Link
            href="/ide"
            className="group flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium bg-[#d7dce1] text-[#0a0c10] hover:bg-white hover:scale-[1.03] active:scale-[0.97] transition-all"
          >
            Launch IDE <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </header>

      {/* hero */}
      <section className="relative mx-auto max-w-6xl px-6 pt-20 pb-24 grid lg:grid-cols-2 gap-14 items-center overflow-hidden">
        <div
          aria-hidden
          className="animate-glow-pulse pointer-events-none absolute -top-24 left-1/4 w-[36rem] h-[36rem] rounded-full bg-[#836ef9] blur-[120px]"
        />
        <div
          aria-hidden
          className="animate-glow-pulse-2 pointer-events-none absolute top-32 right-0 w-[28rem] h-[28rem] rounded-full bg-[#3fb950] blur-[130px]"
        />
        <div className="relative">
          <h1 className="animate-fade-in-up text-[34px] sm:text-[44px] leading-[1.1] font-medium text-[#f2f4f7] mb-5">
            Prove your Solidity is&nbsp;
            <span className="bg-gradient-to-r from-[#836ef9] via-[#f2f4f7] to-[#836ef9] bg-clip-text text-transparent animate-gradient-x">
              safe.
            </span>
            <br />Then ship it.
          </h1>
          <p
            style={{ animationDelay: '120ms' }}
            className="animate-fade-in-up text-[15px] text-[#8b93a1] leading-relaxed mb-8 max-w-md"
          >
            Paraproof is an IDE for Monad contracts that won&apos;t let a broken invariant reach mainnet.
            Write, formally verify, and deploy — without leaving the browser.
          </p>
          <div style={{ animationDelay: '220ms' }} className="animate-fade-in-up flex flex-wrap items-center gap-3">
            <Link
              href="/ide"
              className="group flex items-center gap-1.5 px-4 py-2.5 rounded-md text-[13px] font-medium bg-[#d7dce1] text-[#0a0c10] hover:bg-white hover:scale-[1.03] active:scale-[0.97] transition-all"
            >
              Launch IDE <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#how-it-works"
              className="group flex items-center gap-1.5 px-4 py-2.5 rounded-md text-[13px] font-medium border border-[#1e222a] text-[#d7dce1] hover:border-[#2b3038] hover:scale-[1.03] active:scale-[0.97] transition-all"
            >
              See how it works
              <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>

        {/* mock editor preview */}
        <TiltCard
          wrapperClassName="animate-fade-in-up relative"
          wrapperStyle={{ animationDelay: '160ms' }}
          className="rounded-lg border border-[#1e222a] bg-[#0d1015] shadow-[0_0_0_1px_rgba(255,255,255,0.02)] hover:shadow-[0_30px_70px_-20px_rgba(131,110,249,0.45)] overflow-hidden transition-shadow duration-300"
        >
          <div className="h-9 flex items-center justify-between px-3 border-b border-[#1e222a] bg-[#12151b] text-[11px]">
            <div className="flex items-center gap-2 text-[#6b7280]">
              <div className="flex gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#f85149]/70" />
                <span className="w-2 h-2 rounded-full bg-[#e3b341]/70" />
                <span className="w-2 h-2 rounded-full bg-[#3fb950]/70" />
              </div>
              <span>Contract.sol</span>
            </div>
            <span className="flex items-center gap-1 text-[#3fb950]"><IconCheck /> Verified</span>
          </div>
          <TypingCode lines={MOCK_CODE_LINES} className="p-4 text-[12.5px] leading-relaxed" />
          <div
            className="animate-fade-in-up mx-4 mb-4 flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0f1a12] border border-[#1e3a24] text-[#3fb950] text-[11.5px]"
            style={{ animationDelay: '780ms' }}
          >
            <IconCheck />
            <span>No reentrancy, no underflow — mathematically proven safe</span>
          </div>
        </TiltCard>
      </section>

      {/* features */}
      <section id="features" className="border-t border-[#1e222a] bg-[#0d1015]/40">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Reveal>
            <h2 className="text-[22px] font-medium text-[#f2f4f7] mb-2">Everything between &quot;it compiles&quot; and &quot;it&apos;s safe&quot;</h2>
            <p className="text-[13px] text-[#8b93a1] mb-12 max-w-xl">Paraproof closes the gap most teams paper over with manual review.</p>
          </Reveal>
          <div className="grid sm:grid-cols-2 gap-5">
            {features.map(({ icon: Icon, title, body }, i) => (
              <Reveal key={title} delayMs={i * 80} className="group rounded-lg border border-[#1e222a] bg-[#0a0c10] p-5 transition-colors hover:border-[#2b3038]">
                <div className="w-9 h-9 rounded-md flex items-center justify-center bg-[#151a29] text-[#836ef9] mb-4 transition-transform group-hover:scale-110">
                  <Icon />
                </div>
                <h3 className="text-[14px] font-medium text-[#d7dce1] mb-1.5">{title}</h3>
                <p className="text-[12.5px] text-[#8b93a1] leading-relaxed">{body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* how it works */}
      <section id="how-it-works" className="border-t border-[#1e222a]">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Reveal>
            <h2 className="text-[22px] font-medium text-[#f2f4f7] mb-12">How it works</h2>
          </Reveal>
          <div className="grid sm:grid-cols-3 gap-8">
            {steps.map((s, i) => (
              <Reveal key={s.n} delayMs={i * 100} className="relative">
                <div className="text-[11px] tracking-wider text-[#565d68] mb-3">{s.n}</div>
                <h3 className="text-[15px] font-medium text-[#d7dce1] mb-2">{s.title}</h3>
                <p className="text-[12.5px] text-[#8b93a1] leading-relaxed">{s.body}</p>
                {i < steps.length - 1 && (
                  <div className="animate-bounce-x hidden sm:block absolute top-1 right-[-1.5rem] text-[#2b3038]"><IconArrowRight /></div>
                )}
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="border-t border-[#1e222a] bg-[#0d1015]/40">
        <Reveal className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h2 className="text-[24px] font-medium text-[#f2f4f7] mb-3">Ready to prove your contract is safe?</h2>
          <p className="text-[13px] text-[#8b93a1] mb-8">Open the IDE — no install, no setup.</p>
          <Link
            href="/ide"
            className="group inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md text-[13px] font-medium bg-[#d7dce1] text-[#0a0c10] hover:bg-white hover:scale-[1.03] active:scale-[0.97] transition-all"
          >
            Launch IDE <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </Reveal>
      </section>

      <footer className="border-t border-[#1e222a]">
        <div className="mx-auto max-w-6xl px-6 h-14 flex items-center justify-between text-[11px] text-[#565d68]">
          <span>paraproof</span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#836ef9]" />
            built for Monad Testnet
          </span>
        </div>
      </footer>
    </main>
  );
}
