import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import ContractDeployer from '../lib/contractDeployer.js';
import { connectWallet, ensureChain, SEPOLIA, SEPOLIA_CONFIG, fmtWei, shortAddr, isSepoliaNetwork } from '../lib/eth.js';

export default function ContractManager() {
  const navigate = useNavigate();
  const [account, setAccount] = useState('');
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [selectedContract, setSelectedContract] = useState(null);
  const [contractInfo, setContractInfo] = useState(null);

  const connectWalletHandler = async () => {
    try {
      await ensureChain(SEPOLIA);
      const { signer } = await connectWallet();
      const address = await signer.getAddress();
      setAccount(address);
      setToast('Carteira conectada com sucesso!');
      loadContracts();
    } catch (error) {
      setToast('Erro ao conectar carteira: ' + error.message);
    }
  };

  const loadContracts = () => {
    // Carregar contratos do localStorage
    const data = JSON.parse(localStorage.getItem('caixinha_database') || '{}');
    const caixinhas = Object.values(data.caixinhas || {});
    setContracts(caixinhas.filter(c => c.enderecoContrato));
  };

  const getContractInfo = async (contractAddress) => {
    if (!account) {
      setToast('Conecte sua carteira primeiro!');
      return;
    }

    try {
      setLoading(true);
      const { signer } = await connectWallet();
      const deployer = new ContractDeployer(signer);
      
      const info = await deployer.getContractInfo(contractAddress);
      setContractInfo(info);
      setSelectedContract(contractAddress);
    } catch (error) {
      setToast('Erro ao obter informações: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyContract = async (contractAddress) => {
    if (!account) {
      setToast('Conecte sua carteira primeiro!');
      return;
    }

    try {
      setLoading(true);
      const { signer } = await connectWallet();
      const deployer = new ContractDeployer(signer);
      
      const verification = await deployer.verifyContract(contractAddress);
      
      if (verification.valid) {
        setToast('✅ Contrato válido e funcionando!');
      } else {
        setToast('❌ Contrato inválido: ' + verification.error);
      }
    } catch (error) {
      setToast('Erro na verificação: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContracts();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-3xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="text-5xl mb-4">📋</div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Gerenciador de Contratos</h1>
            <p className="text-gray-600">Visualize e gerencie seus contratos de caixinha</p>
          </div>

          {/* Conectar Carteira */}
          <div className="mb-8">
            {account ? (
              <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                <p className="text-sm text-green-800">
                  ✅ Conectado: {shortAddr(account)}
                </p>
              </div>
            ) : (
              <button
                onClick={connectWalletHandler}
                className="w-full p-4 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 hover:border-blue-400 hover:text-blue-600 transition-colors"
              >
                🔗 Conectar Carteira
              </button>
            )}
          </div>

          {/* Lista de Contratos */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-gray-800">Contratos Deployados</h2>
            
            {contracts.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <div className="text-4xl mb-2">📭</div>
                <p>Nenhum contrato encontrado</p>
                <p className="text-sm">Crie uma caixinha para ver os contratos aqui</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {contracts.map((contract) => (
                  <div key={contract.id} className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-800">{contract.nome}</h3>
                        <p className="text-sm text-gray-600">Meta: {contract.meta} ETH</p>
                        <p className="text-sm text-gray-500">Contrato: {shortAddr(contract.enderecoContrato)}</p>
                        <p className="text-sm text-gray-500">Organizador: {shortAddr(contract.organizador)}</p>
                        {contract.txHash && (
                          <p className="text-sm text-gray-500">Tx: {shortAddr(contract.txHash)}</p>
                        )}
                      </div>
                      
                      <div className="flex space-x-2">
                        <button
                          onClick={() => navigate(`/caixinha/${contract.id}`)}
                          className="px-3 py-1 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600"
                        >
                          📊 Info
                        </button>
                        <button
                          onClick={() => verifyContract(contract.enderecoContrato)}
                          disabled={loading || !account}
                          className="px-3 py-1 bg-green-500 text-white rounded-lg text-sm hover:bg-green-600 disabled:opacity-50"
                        >
                          ✅ Verificar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Informações do Contrato Selecionado */}
          {contractInfo && (
            <div className="mt-8 p-6 bg-gray-50 rounded-xl">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Informações do Contrato
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Endereço:</p>
                  <p className="font-mono text-sm">{contractInfo.address}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Organizador:</p>
                  <p className="font-mono text-sm">{shortAddr(contractInfo.organizer)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Meta:</p>
                  <p className="font-semibold">{fmtWei(contractInfo.goalWei)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Arrecadado:</p>
                  <p className="font-semibold">{fmtWei(contractInfo.totalContributed)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Saldo do Contrato:</p>
                  <p className="font-semibold">{fmtWei(contractInfo.balance)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Status:</p>
                  <p className={`font-semibold ${contractInfo.closed ? 'text-red-600' : 'text-green-600'}`}>
                    {contractInfo.closed ? 'Fechado' : 'Ativo'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Meta Atingida:</p>
                  <p className={`font-semibold ${contractInfo.goalReached ? 'text-green-600' : 'text-orange-600'}`}>
                    {contractInfo.goalReached ? '✅ Sim' : '⏳ Não'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Toast */}
          {toast && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-xl">
              <p className="text-sm text-blue-800">{toast}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
