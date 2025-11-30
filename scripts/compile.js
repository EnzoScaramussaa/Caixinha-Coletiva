import solc from 'solc';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const contractPath = path.join(__dirname, '../contracts/Caixinha.sol');
const source = fs.readFileSync(contractPath, 'utf8');

const input = {
  language: 'Solidity',
  sources: { 'Caixinha.sol': { content: source } },
  settings: { outputSelection: { '*': { '*': ['abi','evm.bytecode'] } } }
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));
const contract = output.contracts['Caixinha.sol'].Caixinha;

const abi = contract.abi;
const bytecode = '0x' + contract.evm.bytecode.object;

fs.writeFileSync(path.join(__dirname, '../src/abi/caixinha.js'),
  `export default ${JSON.stringify(abi, null, 2)};\n`);
fs.writeFileSync(path.join(__dirname, '../src/bytecode/caixinha.js'),
  `export default "${bytecode}";\n`);

console.log('✅ ABI e bytecode salvos em src/abi/ e src/bytecode/');