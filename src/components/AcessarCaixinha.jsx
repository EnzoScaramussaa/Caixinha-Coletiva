import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import database from '../lib/database.js';

export default function AcessarCaixinha() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  
  const [formData, setFormData] = useState({
    codigo: '',
    senha: ''
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.codigo.trim()) {
      setToast('Digite o código da caixinha!');
      return;
    }

    setLoading(true);
    setToast('Verificando caixinha...');

    try {
      // Buscar caixinha pelo código
      const caixinha = database.getCaixinhaByCodigo(formData.codigo.toUpperCase());
      
      if (!caixinha) {
        setToast('Caixinha não encontrada! Verifique o código.');
        setLoading(false);
        return;
      }

      // Verificar se tem senha
      if (caixinha.senha) {
        if (!formData.senha) {
          setToast('Esta caixinha requer senha!');
          setLoading(false);
          return;
        }
        
        if (formData.senha !== caixinha.senha) {
          setToast('Senha incorreta!');
          setLoading(false);
          return;
        }
      }

      setToast('Acesso autorizado!');
      
      // Navegar para a tela da caixinha
      navigate(`/caixinha/${caixinha.id}`, { 
        state: { 
          caixinha,
          codigo: caixinha.codigo
        }
      });

    } catch (error) {
      setToast('Erro ao acessar caixinha: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-3xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="text-5xl mb-4">🔑</div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Acessar Caixinha</h1>
            <p className="text-gray-600">Digite o código e senha (se houver)</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Código da Caixinha */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Código da Caixinha *
              </label>
              <input
                type="text"
                name="codigo"
                value={formData.codigo}
                onChange={handleInputChange}
                placeholder="Ex: ABC12345"
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center text-lg font-mono tracking-wider"
                style={{ textTransform: 'uppercase' }}
                required
              />
              <p className="text-xs text-gray-500">
                💡 O código foi fornecido pelo organizador da caixinha
              </p>
            </div>

            {/* Senha */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Senha (se aplicável)
              </label>
              <input
                type="password"
                name="senha"
                value={formData.senha}
                onChange={handleInputChange}
                placeholder="Digite a senha se necessário"
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-xs text-gray-500">
                🔒 Deixe em branco se a caixinha não tem senha
              </p>
            </div>

            {/* Botões */}
            <div className="space-y-3 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 px-6 rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:from-blue-600 hover:to-indigo-700 transition-all duration-200"
              >
                {loading ? 'Verificando...' : 'Acessar Caixinha'}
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

          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-2">Não tem o código?</p>
              <button
                onClick={() => navigate('/criar')}
                className="text-blue-600 hover:text-blue-800 font-medium text-sm"
              >
                Criar uma nova caixinha
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
