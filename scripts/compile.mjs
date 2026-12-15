import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import solc from 'solc';

const root = new URL('../', import.meta.url);
const names = ['HouseNotes', 'WhotTable', 'WhotChip'];
const sources = Object.fromEntries(names.map(name => {
  const path = `contracts/${name}.sol`;
  return [path, { content: readFileSync(new URL(path, root), 'utf8') }];
}));
const settings = {
  evmVersion: 'cancun',
  optimizer: { enabled: true, runs: 200 },
  outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'evm.deployedBytecode.immutableReferences'] } },
};
const input = { language: 'Solidity', sources, settings };
const compiled = JSON.parse(
  solc.compile(JSON.stringify(input), {
    import(name) {
      const local = new URL(name, root);
      const file = existsSync(local) ? local : new URL(`node_modules/${name}`, root);
      if (!existsSync(file)) return { error: `Unknown import: ${name}` };
      const content = readFileSync(file, 'utf8');
      sources[name] = { content };
      return { contents: content };
    },
  }),
);
const errors = (compiled.errors ?? []).filter((item) => item.severity === 'error');
if (errors.length) throw new Error(errors.map((item) => item.formattedMessage).join('\n'));
const directory = new URL('artifacts/', root);
mkdirSync(directory, { recursive: true });
for (const name of names) {
  const { abi, evm } = compiled.contracts[`contracts/${name}.sol`][name];
  writeFileSync(new URL(`${name}.json`, directory), JSON.stringify({
    compiler: solc.version(), abi, bytecode: `0x${evm.bytecode.object}`, runtime: `0x${evm.deployedBytecode.object}`,
    immutableReferences: evm.deployedBytecode.immutableReferences ?? {},
  }, null, 2));
}
writeFileSync(new URL('standard-input.json', directory), JSON.stringify(input));
console.log(`Compiled ${names.join(' and ')} with solc ${solc.version()} into ${fileURLToPath(directory)}`);
