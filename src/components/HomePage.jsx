import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function HomePage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-3xl shadow-xl p-8 text-center">
          <div className="mb-8">
            <div className="text-6xl mb-4">💰</div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Caixinha Coletiva</h1>
            <p className="text-gray-600">Crie ou acesse uma caixinha de forma simples e segura</p>
          </div>

          <div className="space-y-4">
            <button
              onClick={() => navigate('/criar')}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-4 px-6 rounded-2xl font-semibold text-lg hover:from-green-600 hover:to-emerald-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              <div className="flex items-center justify-center gap-3">
                <span className="text-2xl">➕</span>
                <span>Criar Nova Caixinha</span>
              </div>
            </button>

            <button
              onClick={() => navigate('/acessar')}
              className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-4 px-6 rounded-2xl font-semibold text-lg hover:from-blue-600 hover:to-indigo-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              <div className="flex items-center justify-center gap-3">
                <span className="text-2xl">🔑</span>
                <span>Acessar Caixinha</span>
              </div>
            </button>

            <button
              onClick={() => navigate('/contratos')}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-600 text-white py-4 px-6 rounded-2xl font-semibold text-lg hover:from-purple-600 hover:to-pink-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              <div className="flex items-center justify-center gap-3">
                <span className="text-2xl">📋</span>
                <span>Gerenciar Contratos</span>
              </div>
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              💡 <strong>Dica:</strong> Você pode criar caixinhas com ou sem senha para maior flexibilidade
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            Powered by Ethereum • Transparente • Seguro
          </p>
        </div>
      </div>
    </div>
  );
}
