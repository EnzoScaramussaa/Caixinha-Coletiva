import React from 'react';

export default function CaixinhaInfo({ caixinha, onClose }) {
  if (!caixinha) return null;

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    // Você pode adicionar um toast aqui
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl p-5 max-w-2xl w-full">
        <div className="text-center mb-4">
          <div className="text-4xl mb-2">🎉</div>
          <h2 className="text-xl font-bold text-gray-800 mb-1">Caixinha Criada!</h2>
          <p className="text-sm text-gray-600">Sua caixinha está pronta para receber contribuições</p>
        </div>

        <div className="space-y-3 mb-4">
          {/* Nome */}
          <div className="bg-gray-50 rounded-lg p-3">
            <label className="block text-xs font-medium text-gray-700 mb-1">Nome</label>
            <p className="text-base font-semibold text-gray-800">{caixinha.nome}</p>
          </div>

          {/* Código */}
          <div className="bg-blue-50 rounded-lg p-3">
            <label className="block text-xs font-medium text-gray-700 mb-1">Código da Caixinha</label>
            <div className="flex items-center gap-2">
              <p className="text-xl font-mono font-bold text-blue-800 flex-1">{caixinha.codigo}</p>
              <button
                onClick={() => copyToClipboard(caixinha.codigo)}
                className="px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
              >
                Copiar
              </button>
            </div>
            <p className="text-xs text-blue-600 mt-1">Compartilhe este código com os participantes</p>
          </div>

          {/* Meta */}
          <div className="bg-green-50 rounded-lg p-3">
            <label className="block text-xs font-medium text-gray-700 mb-1">Meta</label>
            <p className="text-lg font-bold text-green-800">{caixinha.meta} ETH</p>
          </div>

          {/* Endereço do Contrato */}
          <div className="bg-gray-50 rounded-lg p-3">
            <label className="block text-xs font-medium text-gray-700 mb-1">Contrato Blockchain</label>
            <div className="flex items-center gap-2">
              <p className="text-xs font-mono text-gray-600 flex-1 break-all">{caixinha.enderecoContrato}</p>
              <button
                onClick={() => copyToClipboard(caixinha.enderecoContrato)}
                className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-700 whitespace-nowrap"
              >
                Copiar
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              <span className="text-xs px-2 py-0.5 bg-green-100 text-green-800 rounded-full">
                ✅ Deployado na Sepolia
              </span>
              {caixinha.txHash && (
                <span className="text-xs text-gray-500">
                  TX: {caixinha.txHash.slice(0, 10)}...
                </span>
              )}
            </div>
            <div className="mt-1.5">
              <a
                href={`https://sepolia.etherscan.io/address/${caixinha.enderecoContrato}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-600 hover:text-blue-800 underline"
              >
                🔗 Ver no Etherscan
              </a>
            </div>
          </div>

          {/* Status de Proteção */}
          {caixinha.senha && (
            <div className="bg-yellow-50 rounded-lg p-3">
              <label className="block text-xs font-medium text-gray-700 mb-1">Proteção</label>
              <p className="text-xs text-yellow-800">🔒 Esta caixinha está protegida por senha</p>
            </div>
          )}
        </div>

        {/* Instruções */}
        <div className="bg-blue-50 rounded-lg p-3 mb-4">
          <h3 className="font-semibold text-blue-800 mb-1.5 text-sm">📋 Próximos passos:</h3>
          <ul className="text-xs text-blue-700 space-y-0.5">
            <li>• Compartilhe o código com os participantes</li>
            <li>• Eles podem acessar em "Acessar Caixinha"</li>
            <li>• Monitore o progresso na sua caixinha</li>
            <li>• Quando atingir a meta, você pode sacar</li>
          </ul>
        </div>

        {/* Botões */}
        <div className="space-y-2">
          <button
            onClick={() => window.location.href = `/caixinha/${caixinha.id}`}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-2 px-4 rounded-lg font-semibold text-sm hover:from-green-600 hover:to-emerald-700 transition-all duration-200"
          >
            Ir para a Caixinha
          </button>
          
          <button
            onClick={onClose}
            className="w-full bg-gray-100 text-gray-700 py-2 px-4 rounded-lg font-semibold text-sm hover:bg-gray-200 transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
