import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { monadTestnet } from 'viem/chains';

// Get a free project id at https://cloud.walletconnect.com and set
// NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID to enable WalletConnect (QR) connections.
// Injected wallets (MetaMask, Rabby, etc.) work without it.
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || 'paraproof-dev-placeholder';

export const wagmiConfig = getDefaultConfig({
  appName: 'Paraproof',
  projectId,
  chains: [monadTestnet],
  ssr: true,
});
