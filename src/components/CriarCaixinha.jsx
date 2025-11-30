import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import ABI from '../abi/caixinha.js';
import { connectWallet, ensureChain, SEPOLIA, SEPOLIA_CONFIG } from '../lib/eth.js';
import database from '../lib/database.js';
import ContractDeployer from '../lib/contractDeployer.js';
import CaixinhaInfo from './CaixinhaInfo.jsx';

export default function CriarCaixinha() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [caixinhaCriada, setCaixinhaCriada] = useState(null);
  
  const [formData, setFormData] = useState({
    meta: '',
    senha: '',
    temSenha: false,
    nome: ''
  });

  const [account, setAccount] = useState('');

  // Função para testar o contrato após criação
  const testContract = async (contractAddress, signer) => {
    try {
      const contract = new ethers.Contract(contractAddress, ABI, signer);
      const organizer = await contract.organizer();
      const goalWei = await contract.goalWei();
      const closed = await contract.closed();
      
      console.log("Teste do contrato:", {
        address: contractAddress,
        organizer: organizer,
        goalWei: goalWei.toString(),
        closed: closed
      });
      
      return {
        success: true,
        organizer: organizer,
        goalWei: goalWei,
        closed: closed
      };
    } catch (error) {
      console.error("Erro ao testar contrato:", error);
      return {
        success: false,
        error: error.message
      };
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const connectWalletHandler = async () => {
    try {
      await ensureChain(SEPOLIA);
      const { signer } = await connectWallet();
      const address = await signer.getAddress();
      setAccount(address);
      setToast('Carteira conectada com sucesso!');
    } catch (error) {
      setToast('Erro ao conectar carteira: ' + error.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!account) {
      setToast('Conecte sua carteira primeiro!');
      return;
    }

    if (!formData.meta || parseFloat(formData.meta) <= 0) {
      setToast('Digite uma meta válida!');
      return;
    }

    if (formData.temSenha && (!formData.senha || formData.senha.length < 4)) {
      setToast('A senha deve ter pelo menos 4 caracteres!');
      return;
    }

    setLoading(true);
    setToast('Criando caixinha...');

    try {
      // Conectar à carteira
      const { signer } = await connectWallet();
      
      // Obter endereço da carteira conectada
      const walletAddress = await signer.getAddress();
      console.log("Endereço da carteira conectada:", walletAddress);
      
      // Converter meta para Wei
      const goalWei = ethers.parseEther(formData.meta);
      
      // Fazer deploy do contrato
      setToast('Fazendo deploy do contrato...');
      const deployer = new ContractDeployer(signer);
      
      // Fazer deploy do contrato real na Sepolia
      const useSimulation = import.meta.env.VITE_USE_SIMULATION === 'true';
      console.log("Usando simulação:", useSimulation);
      
      const deployResult = useSimulation 
        ? await deployer.simulateDeploy(goalWei)
        : await deployer.deployContract(goalWei);
      const enderecoContrato = deployResult.address;
      
      // Verificar se o deploy foi bem-sucedido
      if (!enderecoContrato) {
        throw new Error('Falha no deploy do contrato');
      }
      
      setToast('Contrato deployado! Salvando caixinha...');
      
      // Gerar código único
      const codigo = database.generateCodigo();
      
      // Criar caixinha no banco de dados
      const caixinha = database.createCaixinha({
        codigo,
        senha: formData.temSenha ? formData.senha : null,
        organizador: walletAddress, // Usar endereço da carteira conectada
        meta: formData.meta,
        enderecoContrato,
        nome: formData.nome || 'Caixinha sem nome',
        txHash: deployResult.txHash,
        dataDeploy: new Date().toISOString()
      });

      console.log("Caixinha criada:", caixinha);
      console.log("Endereço do contrato salvo:", enderecoContrato);
      console.log("Organizador salvo:", walletAddress);
      
      if (deployResult.etherscanUrl) {
        console.log("🔗 Verificar no Etherscan:", deployResult.etherscanUrl);
      }
      
      // Verificar se o contrato está funcionando (apenas para contratos reais)
      if (!useSimulation) {
        setToast('Verificando contrato...');
        const testResult = await testContract(enderecoContrato, signer);
        
        if (testResult.success) {
          console.log("Organizador do contrato:", testResult.organizer);
          console.log("Organizador da carteira:", walletAddress);
          
          if (testResult.organizer.toLowerCase() !== walletAddress.toLowerCase()) {
            console.warn("⚠️ Organizador do contrato não confere com a carteira!");
            setToast('⚠️ Aviso: Organizador do contrato não confere com a carteira');
          } else {
            console.log("✅ Organizador do contrato confere com a carteira!");
            setToast('✅ Contrato verificado e funcionando!');
          }
        } else {
          console.error("Erro ao verificar contrato:", testResult.error);
          setToast('⚠️ Contrato criado mas não foi possível verificar');
        }
      } else {
        setToast('✅ Caixinha simulada criada com sucesso!');
      }
      
      setCaixinhaCriada(caixinha);

    } catch (error) {
      console.error('Erro ao criar caixinha:', error);
      setToast('Erro ao criar caixinha: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-3xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="text-5xl mb-4">➕</div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Criar Nova Caixinha</h1>
            <p className="text-gray-600">Configure sua caixinha coletiva</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Conectar Carteira */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Carteira Ethereum
              </label>
              {account ? (
                <div className="p-3 bg-green-50 border border-green-200 rounded-xl">
                  <p className="text-sm text-green-800">
                    ✅ Conectado: {account.slice(0, 6)}...{account.slice(-4)}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={connectWalletHandler}
                  className="w-full p-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 hover:border-blue-400 hover:text-blue-600 transition-colors"
                >
                  🔗 Conectar Carteira
                </button>
              )}
            </div>

            {/* Nome da Caixinha */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Nome da Caixinha (opcional)
              </label>
              <input
                type="text"
                name="nome"
                value={formData.nome}
                onChange={handleInputChange}
                placeholder="Ex: Viagem para a praia"
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            {/* Meta */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Meta (ETH) *
              </label>
              <input
                type="number"
                name="meta"
                value={formData.meta}
                onChange={handleInputChange}
                step="0.001"
                min="0"
                placeholder="0.5"
                required
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            {/* Senha */}
            <div className="space-y-3">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  name="temSenha"
                  checked={formData.temSenha}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                />
                <label className="ml-2 block text-sm text-gray-700">
                  Proteger com senha
                </label>
              </div>

              {formData.temSenha && (
                <input
                  type="password"
                  name="senha"
                  value={formData.senha}
                  onChange={handleInputChange}
                  placeholder="Digite a senha"
                  className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              )}
            </div>

            {/* Botões */}
            <div className="space-y-3 pt-4">
              <button
                type="submit"
                disabled={loading || !account}
                className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-3 px-6 rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:from-green-600 hover:to-emerald-700 transition-all duration-200"
              >
                {loading ? 'Criando...' : 'Criar Caixinha'}
              </button>

              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full bg-gray-100 text-gray-700 py-3 px-6 rounded-xl font-semibold hover:bg-gray-200 transition-colors"
              >
                Voltar
              </button>
              
            </div>
          </form>

          {toast && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-xl">
              <p className="text-sm text-blue-800">{toast}</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal de informações da caixinha criada */}
      {caixinhaCriada && (
        <CaixinhaInfo 
          caixinha={caixinhaCriada} 
          onClose={() => {
            setCaixinhaCriada(null);
            navigate(`/caixinha/${caixinhaCriada.id}`);
          }} 
        />
      )}
    </div>
  );
}
