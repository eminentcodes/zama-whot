import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default {
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingRoot: root,
  turbopack: { root },
  serverExternalPackages: ['@zama-fhe/sdk', '@fhevm/sdk'],
  outputFileTracingIncludes: { '/*': ['./config/lineup.json', './artifacts/ThreeCups.json', './deployments/sepolia.json'], '/api/house-note': ['./artifacts/HouseNotes.json', './deployments/house-notes.json'], '/api/whot**': ['./artifacts/WhotTable.json', './deployments/whot.json'] },
};
