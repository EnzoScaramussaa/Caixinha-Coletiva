// Endereços de contratos conhecidos para desenvolvimento e teste
// Estes são contratos pré-deployados que podem ser usados para testes

export const KNOWN_CONTRACTS = {
  // Contrato de teste na Sepolia (substitua por um endereço real se disponível)
  SEPOLIA_TEST: "0x0000000000000000000000000000000000000000", // Placeholder
  
  // Para desenvolvimento local
  LOCAL_DEV: "0x0000000000000000000000000000000000000000", // Placeholder
};

// Função para obter um endereço de contrato válido para testes
export function getTestContractAddress() {
  // Retorna um endereço simulado para desenvolvimento
  return "0x" + Array.from({length: 40}, () => 
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
}

// Função para verificar se um endereço é um contrato de teste
export function isTestContract(address) {
  return address && address.startsWith("0x") && address.length === 42;
}

export default {
  KNOWN_CONTRACTS,
  getTestContractAddress,
  isTestContract
};
