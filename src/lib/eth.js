import { ethers } from "ethers";

// Configurações da rede Sepolia
export const SEPOLIA = 11155111n;
export const SEPOLIA_CONFIG = {
  chainId: SEPOLIA,
  chainName: "Sepolia",
  nativeCurrency: {
    name: "Sepolia Ether",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: [
    "https://sepolia.infura.io/v3/",
    "https://rpc.sepolia.org",
    "https://sepolia.gateway.tenderly.co",
  ],
  blockExplorerUrls: ["https://sepolia.etherscan.io"],
};

export function shortAddr(addr) {
  return addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "-";
}

export function fmtWei(wei) {
  try {
    return `${ethers.formatEther(wei)} ETH`;
  } catch {
    return "-";
  }
}

export async function getProvider() {
  if (!window.ethereum) throw new Error("MetaMask não encontrada");
  return new ethers.BrowserProvider(window.ethereum);
}

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("MetaMask não encontrada");
  }
  
  // Forçar popup da MetaMask
  const accounts = await window.ethereum.request({ 
    method: 'eth_requestAccounts' 
  });
  
  if (!accounts || accounts.length === 0) {
    throw new Error("Nenhuma conta conectada");
  }
  
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const network = await provider.getNetwork();
  
  return { provider, signer, network };
}

export async function ensureChain(targetChainId = SEPOLIA) {
  if (!targetChainId) return;
  
  const provider = await getProvider();
  const net = await provider.getNetwork();
  const cur = net.chainId;
  
  if (BigInt(targetChainId) === cur) return;
  
  try {
    // Tentar trocar para a rede
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: `0x${BigInt(targetChainId).toString(16)}` }],
    });
  } catch (switchError) {
    // Se a rede não existir, adicionar
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [SEPOLIA_CONFIG],
        });
      } catch (addError) {
        throw new Error(`Falha ao adicionar rede Sepolia: ${addError.message}`);
      }
    } else {
      throw new Error(`Falha ao trocar para rede Sepolia: ${switchError.message}`);
    }
  }
}

// Função para verificar se está na rede Sepolia
export function isSepoliaNetwork(chainId) {
  return BigInt(chainId) === SEPOLIA;
}

// Função para obter URL do Etherscan da Sepolia
export function getEtherscanUrl(txHash) {
  return `https://sepolia.etherscan.io/tx/${txHash}`;
}
