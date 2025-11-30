import { ethers } from "ethers";
import ABI from "../abi/caixinha.js";
import BYTECODE from "../bytecode/caixinha.js";
import { SEPOLIA, SEPOLIA_CONFIG } from "./eth.js";

export class ContractDeployer {
  constructor(signer) {
    this.signer = signer;
  }

  async deployContract(goalWei) {
    if (!this.signer) throw new Error("Signer ausente");
    if (!BYTECODE || BYTECODE.length < 4) throw new Error("Bytecode inválido");
    if (goalWei <= 0n) throw new Error("Meta inválida");

    // Verificar se está na rede Sepolia
    const network = await this.signer.provider.getNetwork();
    if (network.chainId !== SEPOLIA) {
      throw new Error(`Rede incorreta. Deploy deve ser feito na Sepolia (Chain ID: ${SEPOLIA}). Rede atual: ${network.name} (${network.chainId})`);
    }

    console.log("Iniciando deploy real na Sepolia...");
    console.log("Meta:", ethers.formatEther(goalWei), "ETH");
    console.log("Rede:", network.name, "Chain ID:", network.chainId);

    const factory = new ethers.ContractFactory(ABI, BYTECODE, this.signer);
    const contract = await factory.deploy(goalWei);
    
    console.log("Aguardando confirmação do deploy...");
    const receipt = await contract.deploymentTransaction().wait();
    const address = await contract.getAddress();
    
    if (!address) throw new Error("Falha no deploy");

    console.log("✅ Contrato deployado com sucesso na Sepolia!");
    console.log("Endereço:", address);
    console.log("Tx Hash:", receipt?.hash);
    console.log("Etherscan:", `https://sepolia.etherscan.io/address/${address}`);

    return { 
      address, 
      txHash: receipt?.hash ?? null,
      etherscanUrl: `https://sepolia.etherscan.io/address/${address}`
    };
  }

  // Método para simular deploy (para desenvolvimento/testes)
  async simulateDeploy(goalWei) {
    try {
      if (!goalWei || goalWei <= 0) {
        throw new Error("Meta deve ser maior que zero");
      }

      console.log("Simulando deploy do contrato...");
      console.log("Meta:", ethers.formatEther(goalWei), "ETH");
      
      // Simular delay de deploy
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Gerar endereço simulado (formato válido de endereço Ethereum)
      const address = "0x" + Array.from({length: 40}, () => 
        Math.floor(Math.random() * 16).toString(16)
      ).join('');
      
      const txHash = "0x" + Array.from({length: 64}, () => 
        Math.floor(Math.random() * 16).toString(16)
      ).join('');
      
      console.log("Deploy simulado concluído!");
      console.log("Endereço simulado:", address);
      console.log("Tx Hash simulado:", txHash);
      
      return {
        address,
        txHash,
        goalWei: goalWei.toString(),
        organizer: await this.signer.getAddress(),
        simulated: true
      };
    } catch (error) {
      console.error("Erro na simulação:", error);
      throw new Error(`Erro na simulação: ${error.message}`);
    }
  }

  // Método para verificar se um contrato foi deployado corretamente
  async verifyContract(address) {
    try {
      if (!this.signer) {
        throw new Error("Signer não fornecido");
      }

      const contract = new ethers.Contract(address, ABI, this.signer);
      
      // Verificar se o contrato responde
      const organizer = await contract.organizer();
      const goalWei = await contract.goalWei();
      const closed = await contract.closed();
      
      return {
        valid: true,
        organizer,
        goalWei: goalWei.toString(),
        closed,
        address
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message,
        address
      };
    }
  }

  async getContractInfo(address) {
    const provider = this.signer.provider;
    const code = await provider.getCode(address);
    if (code === "0x") throw new Error("Endereço não é contrato");
    const c = new ethers.Contract(address, ABI, provider);
    const [organizer, goalWei, closed, totalWei, balance] = await Promise.all([
      c.organizer(), c.goalWei(), c.closed(), c.totalContributed(), c.getBalance()
    ]);
    return {
      organizer, goalWei: goalWei.toString(), closed,
      totalContributed: totalWei.toString(),
      balance: balance.toString(),
      goalReached: totalWei >= goalWei
    };
  }
}

export default ContractDeployer;
