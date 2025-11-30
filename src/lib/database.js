// Sistema de banco de dados simples usando localStorage
class Database {
  constructor() {
    this.storageKey = 'caixinha_database';
    this.init();
  }

  init() {
    if (!localStorage.getItem(this.storageKey)) {
      localStorage.setItem(this.storageKey, JSON.stringify({
        caixinhas: {},
        usuarios: {}
      }));
    }
  }

  getData() {
    return JSON.parse(localStorage.getItem(this.storageKey));
  }

  saveData(data) {
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }

  // Métodos para caixinhas
  createCaixinha(caixinhaData) {
    const data = this.getData();
    const id = this.generateId();
    
    const caixinha = {
      id,
      codigo: caixinhaData.codigo,
      senha: caixinhaData.senha || null,
      organizador: caixinhaData.organizador,
      meta: caixinhaData.meta,
      enderecoContrato: caixinhaData.enderecoContrato,
      nome: caixinhaData.nome || 'Caixinha sem nome',
      txHash: caixinhaData.txHash || null,
      dataCriacao: new Date().toISOString(),
      dataDeploy: caixinhaData.dataDeploy || new Date().toISOString(),
      ativa: true,
      participantes: [caixinhaData.organizador],
      totalArrecadado: '0',
      status: 'ativa' // ativa, concluida, cancelada
    };

    data.caixinhas[id] = caixinha;
    this.saveData(data);
    return caixinha;
  }

  getCaixinhaByCodigo(codigo) {
    const data = this.getData();
    return Object.values(data.caixinhas).find(c => c.codigo === codigo && c.ativa);
  }

  getCaixinhaById(id) {
    const data = this.getData();
    return data.caixinhas[id];
  }

  updateCaixinha(id, updates) {
    const data = this.getData();
    if (data.caixinhas[id]) {
      data.caixinhas[id] = { ...data.caixinhas[id], ...updates };
      this.saveData(data);
      return data.caixinhas[id];
    }
    return null;
  }

  addParticipante(codigo, endereco) {
    const data = this.getData();
    const caixinha = Object.values(data.caixinhas).find(c => c.codigo === codigo);
    if (caixinha && !caixinha.participantes.includes(endereco)) {
      caixinha.participantes.push(endereco);
      this.saveData(data);
    }
  }

  // Métodos para usuários
  createUsuario(usuarioData) {
    const data = this.getData();
    const id = this.generateId();
    
    const usuario = {
      id,
      endereco: usuarioData.endereco,
      nome: usuarioData.nome || 'Usuário Anônimo',
      dataCriacao: new Date().toISOString(),
      caixinhasParticipando: []
    };

    data.usuarios[id] = usuario;
    this.saveData(data);
    return usuario;
  }

  getUsuarioByEndereco(endereco) {
    const data = this.getData();
    return Object.values(data.usuarios).find(u => u.endereco.toLowerCase() === endereco.toLowerCase());
  }

  // Utilitários
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  generateCodigo() {
    return Math.random().toString(36).substr(2, 8).toUpperCase();
  }

  // Limpar dados (para desenvolvimento)
  clearAll() {
    localStorage.removeItem(this.storageKey);
    this.init();
  }

  // Exportar dados
  exportData() {
    return this.getData();
  }

  // Importar dados
  importData(data) {
    this.saveData(data);
  }
}

export default new Database();
