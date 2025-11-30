import React, { useEffect, useMemo, useState, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { ethers } from "ethers";
import ABI from "../abi/caixinha.js";
import { SEPOLIA, SEPOLIA_CONFIG, shortAddr, fmtWei, connectWallet, ensureChain, isSepoliaNetwork, getEtherscanUrl } from "../lib/eth.js";
import database from "../lib/database.js";

const TARGET_CHAIN = BigInt(import.meta.env.VITE_TARGET_CHAIN_ID || SEPOLIA);

export default function CaixinhaPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState(0n);

  const [contract, setContract] = useState(null);
  const [caixinha, setCaixinha] = useState(null);

  const [organizer, setOrganizer] = useState("");
  const [goalWei, setGoalWei] = useState(0n);
  const [totalWei, setTotalWei] = useState(0n);
  const [closed, setClosed] = useState(false);
  const [myContribution, setMyContribution] = useState(0n);
  const [events, setEvents] = useState([]); // Array de eventos: { type: 'contributed' | 'withdrawn', tx, from, to, amount, newTotal?, timestamp? }

  const [amountEth, setAmountEth] = useState("0.005");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const progress = useMemo(() => {
    const g = Number(ethers.formatEther(goalWei || 0n));
    const t = Number(ethers.formatEther(totalWei || 0n));
    if (!g || g === 0) return 0;
    const p = (t / g) * 100;
    const result = Math.max(0, Math.min(100, isFinite(p) ? p : 0));
    console.log("📊 Progresso calculado:", {
      goal: g,
      total: t,
      progress: result,
      goalWei: goalWei.toString(),
      totalWei: totalWei.toString()
    });
    return result;
  }, [goalWei, totalWei]);

  const isOrganizer = useMemo(() => {
    const result = organizer && account && organizer.toLowerCase() === account.toLowerCase();
    return result;
  }, [organizer, account]);

  const canWithdraw = useMemo(() => {
    const result = !closed && totalWei >= goalWei && isOrganizer;
    console.log("Pode sacar:", {
      closed: closed,
      totalWei: totalWei.toString(),
      goalWei: goalWei.toString(),
      isOrganizer: isOrganizer,
      canWithdraw: result
    });
    return result;
  }, [closed, totalWei, goalWei, isOrganizer]);

  // Carregar dados da caixinha
  useEffect(() => {
    const caixinhaData = location.state?.caixinha || database.getCaixinhaById(id);
    if (caixinhaData) {
      setCaixinha(caixinhaData);
      console.log("Caixinha carregada:", caixinhaData);
      console.log("Endereço do contrato:", caixinhaData.enderecoContrato);
    } else {
      setToast("Caixinha não encontrada!");
      navigate('/');
    }
  }, [id, location.state, navigate]);

  async function onConnect() {
    try {
      // Verificar se MetaMask está disponível
      if (!window.ethereum) {
        throw new Error("MetaMask não encontrada. Instale a extensão MetaMask.");
      }

      setToast("Abrindo MetaMask...");

      // Forçar popup da MetaMask - método mais direto
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      });

      if (!accounts || accounts.length === 0) {
        throw new Error("Nenhuma conta conectada");
      }

      setToast("Configurando rede Sepolia...");

      // Configurar rede Sepolia
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xaa36a7' }], // 11155111 em hex
        });
      } catch (switchError) {
        // Se a rede não existir, adicionar
        if (switchError.code === 4902) {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: '0xaa36a7',
              chainName: 'Sepolia',
              nativeCurrency: {
                name: 'Sepolia Ether',
                symbol: 'ETH',
                decimals: 18,
              },
              rpcUrls: ['https://sepolia.infura.io/v3/'],
              blockExplorerUrls: ['https://sepolia.etherscan.io'],
            }],
          });
        } else {
          throw switchError;
        }
      }

      setToast("Estabelecendo conexão...");

      // Criar provider e signer
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();

      setProvider(provider);
      setSigner(signer);
      setAccount(accounts[0]);
      setChainId(network.chainId);

      console.log("MetaMask conectada:", {
        account: accounts[0],
        chainId: network.chainId,
        network: network.name
      });

      // Configurar listeners
      window.ethereum?.on?.("accountsChanged", (accs) => {
        setAccount(accs?.[0] || "");
        if (contract) refreshSelf(contract);
      });
      window.ethereum?.on?.("chainChanged", () => window.location.reload());

      setToast("✅ MetaMask conectada com sucesso!");
    } catch (e) {
      console.error("Erro ao conectar MetaMask:", e);
      if (e.message.includes("User rejected") || e.code === 4001) {
        setToast("❌ Conexão cancelada. Nenhuma alteração foi feita.");
      } else if (e.message.includes("MetaMask")) {
        setToast("Erro na MetaMask: " + e.message);
      } else {
        setToast("Falha ao conectar: " + e.message);
      }
    }
  }

  async function attachContract() {
    try {
      if (!caixinha?.enderecoContrato) {
        setToast("Endereço do contrato não encontrado");
        return;
      }
      if (!ethers.isAddress(caixinha.enderecoContrato)) {
        setToast("Endereço do contrato inválido");
        return;
      }
      if (!signer) {
        setToast("Conecte a carteira primeiro");
        return;
      }

      // Verificar se a MetaMask está conectada e na rede correta
      if (!window.ethereum) {
        setToast("MetaMask não encontrada. Instale a extensão MetaMask.");
        return;
      }

      // Verificar se está na rede Sepolia
      const network = await signer.provider.getNetwork();
      if (!isSepoliaNetwork(network.chainId)) {
        setToast(`Rede incorreta. Conecte à rede Sepolia (Chain ID: ${SEPOLIA}). Rede atual: ${network.name} (${network.chainId})`);
        return;
      }

      console.log("Criando instância do contrato...");
      const c = new ethers.Contract(caixinha.enderecoContrato, ABI, signer);

      // Verificar se o contrato existe e responde
      try {
        console.log("Verificando se contrato existe...");
        const code = await signer.provider.getCode(caixinha.enderecoContrato);
        console.log("Código do contrato:", code);

        if (code === "0x") {
          // Verificar se é um contrato simulado (desenvolvimento)
          const isSimulated = isSimulatedContract(caixinha);
          if (isSimulated) {
            console.warn("Usando contrato simulado para desenvolvimento");
            setToast("Modo de desenvolvimento: contrato simulado");
            // Para contratos simulados, pular a validação
            setContract(c);
            await refreshAll(c);
            setToast("✅ Contrato simulado carregado com sucesso!");
            return;
          } else {
            setToast("❌ Endereço não é um contrato válido na Sepolia.");
            return;
          }
        }

        // Verificar se o código é válido (não apenas "0x")
        if (code.length < 4) {
          setToast("❌ Endereço não contém código de contrato válido.");
          return;
        }

        // Testar se o contrato responde chamando organizer()
        console.log("Testando chamada organizer()...");
        try {
          const organizerResult = await c.organizer();
          console.log("Resultado organizer():", organizerResult);

          if (!organizerResult || organizerResult === "0x0000000000000000000000000000000000000000") {
            setToast("Contrato não responde corretamente. Verifique se está na rede correta.");
            return;
          }
        } catch (organizerError) {
          console.error("Erro ao chamar organizer():", organizerError);

          // Se for erro de decodificação, pode ser contrato simulado
          if (organizerError.message.includes("could not decode result data") ||
            organizerError.message.includes("BAD_DATA")) {
            console.warn("Contrato pode ser simulado ou não funcional");
            setToast("⚠️ Contrato não funcional. Pode ser simulado ou não deployado corretamente.");
            return;
          }

          throw organizerError;
        }

      } catch (error) {
        console.error("Erro de validação do contrato:", error);
        if (error.message.includes("network")) {
          setToast("Erro de rede. Verifique se está conectado à Sepolia.");
        } else if (error.message.includes("user rejected")) {
          setToast("❌ Transação cancelada pelo usuário.");
        } else {
          setToast("Contrato não responde. Verifique se está na rede correta e conectado à MetaMask.");
        }
        return;
      }

      setContract(c);
      await refreshAll(c);
      setToast("✅ Contrato carregado com sucesso!");
    } catch (e) {
      console.error("Erro geral no attachContract:", e);
      setToast(e.message || "Falha ao carregar contrato");
    }
  }

  async function refreshAll(c = contract) {
    if (!c) {
      console.warn("refreshAll: contrato não disponível");
      return;
    }
    
    try {
      console.log("🔄 Iniciando refreshAll...");
      
      // Verificar se o contrato realmente existe no blockchain
      const currentProvider = provider || signer?.provider;
      let isRealContract = false;
      
      if (currentProvider) {
        try {
          const code = await currentProvider.getCode(c.target);
          isRealContract = code !== "0x" && code.length > 4;
          console.log("Contrato verificado no blockchain:", {
            address: c.target,
            hasCode: isRealContract,
            codeLength: code.length
          });
        } catch (error) {
          console.warn("Erro ao verificar código do contrato:", error);
        }
      }
      
      // Se o contrato não existe no blockchain E foi marcado como simulado, usar dados simulados
      if (!isRealContract && isSimulatedContract(caixinha)) {
        console.log("Usando dados simulados para contrato simulado");
        const simulatedData = createSimulatedContractData(caixinha);
        setOrganizer(simulatedData.organizer);
        setGoalWei(simulatedData.goalWei);
        setTotalWei(simulatedData.totalContributed);
        setClosed(simulatedData.closed);
        setMyContribution(simulatedData.myContribution);
        setEvents([]); // Sem eventos para contratos simulados
        return;
      }

      // Se chegou aqui, é um contrato real - buscar dados do blockchain
      console.log("Buscando dados do contrato real no blockchain...");
      const [o, g, t, cl] = await Promise.all([
        c.organizer(), 
        c.goalWei(), 
        c.getTotal(), 
        c.closed()
      ]);

      console.log("✅ Dados do contrato carregados:", {
        organizer: o,
        goalWei: g.toString(),
        totalWei: t.toString(),
        closed: cl,
        account: account
      });

      // Atualizar todos os estados
      setOrganizer(o); 
      setGoalWei(g); 
      setTotalWei(t); 
      // IMPORTANTE: Atualizar closed do contrato para garantir sincronização após reload
      console.log("Atualizando estado closed:", cl);
      setClosed(cl);
      
      console.log("Estados atualizados. Atualizando contribuição pessoal...");
      await refreshSelf(c);
      
      // Garantir que temos provider antes de carregar eventos
      if (currentProvider) {
        console.log("Carregando eventos...");
        await loadEvents(c);
      } else {
        console.warn("Provider não disponível para carregar eventos, tentando novamente em breve...");
        // Tentar novamente após um pequeno delay
        setTimeout(() => {
          const retryProvider = provider || signer?.provider;
          if (retryProvider) {
            loadEvents(c);
          }
        }, 1000);
      }
      
      console.log("✅ refreshAll concluído. Progresso:", {
        goal: ethers.formatEther(g),
        total: ethers.formatEther(t),
        progress: Number(ethers.formatEther(t)) / Number(ethers.formatEther(g || 1n)) * 100
      });
    } catch (error) {
      console.error("❌ Erro ao carregar dados do contrato:", error);
      setToast("Erro ao carregar dados do contrato. Verifique se o endereço está correto e o contrato foi deployado.");
    }
  }

  async function refreshSelf(c = contract) {
    if (!c || !signer) {
      console.warn("refreshSelf: contrato ou signer não disponível");
      return;
    }
    try {
      const me = await signer.getAddress();
      const contribution = await c.contributions(me);
      console.log("Minha contribuição atualizada:", ethers.formatEther(contribution), "ETH");
      setMyContribution(contribution);
    } catch (error) {
      console.error("Erro ao atualizar minha contribuição:", error);
    }
  }

  async function loadEvents(c = contract) {
    if (!c) {
      console.warn("loadEvents: contrato não disponível");
      return;
    }
    
    // Garantir que temos um provider disponível
    const currentProvider = provider || signer?.provider;
    if (!currentProvider) {
      console.warn("loadEvents: provider não disponível");
      return;
    }

    try {
      console.log("Carregando eventos do contrato:", c.target);
      const iface = new ethers.Interface(ABI);
      
      // Buscar eventos de contribuição
      const contributedTopic = iface.getEvent("Contributed").topicHash;
      const withdrawnTopic = iface.getEvent("Withdrawn").topicHash;
      
      // Buscar todos os logs do contrato
      const allLogs = await currentProvider.getLogs({
        address: c.target,
        fromBlock: 0n, 
        toBlock: "latest"
      });
      
      console.log(`Encontrados ${allLogs.length} logs totais`);
      
      const parsedEvents = [];
      
      for (const log of allLogs) {
        try {
          // Tentar parsear como Contributed
          if (log.topics[0] === contributedTopic) {
            const parsed = iface.parseLog(log);
            parsedEvents.push({
              type: 'contributed',
              tx: log.transactionHash,
              from: parsed.args[0],
              to: null,
              amount: parsed.args[1],
              newTotal: parsed.args[2],
              blockNumber: log.blockNumber
            });
          }
          // Tentar parsear como Withdrawn
          else if (log.topics[0] === withdrawnTopic) {
            const parsed = iface.parseLog(log);
            parsedEvents.push({
              type: 'withdrawn',
              tx: log.transactionHash,
              from: null,
              to: parsed.args[0],
              amount: parsed.args[1],
              newTotal: null,
              blockNumber: log.blockNumber
            });
          }
        } catch (parseError) {
          console.warn("Erro ao fazer parse do log:", parseError, log);
        }
      }
      
      // Ordenar por blockNumber (mais recente primeiro)
      parsedEvents.sort((a, b) => {
        if (b.blockNumber !== a.blockNumber) {
          return Number(b.blockNumber - a.blockNumber);
        }
        return 0;
      });
      
      console.log(`Eventos parseados: ${parsedEvents.length} (${parsedEvents.filter(e => e.type === 'contributed').length} contribuições, ${parsedEvents.filter(e => e.type === 'withdrawn').length} saques)`);
      
      // Se houver eventos de saque, a caixinha foi fechada
      const hasWithdrawn = parsedEvents.some(e => e.type === 'withdrawn');
      if (hasWithdrawn) {
        console.log("Evento de saque detectado! Caixinha deve estar fechada.");
        setClosed(true);
      }
      
      // Se houver eventos de contribuição, atualizar o total com o último
      const lastContribution = parsedEvents.find(e => e.type === 'contributed');
      if (lastContribution && lastContribution.newTotal) {
        console.log("Atualizando total a partir do último evento de contribuição:", {
          newTotal: lastContribution.newTotal.toString()
        });
        setTotalWei(lastContribution.newTotal);
      }
      
      setEvents(parsedEvents);
    } catch (e) {
      console.error("Erro ao carregar eventos:", e);
      setToast("Erro ao carregar histórico de transações: " + e.message);
    }
  }

  // Listener de eventos do contrato
  useEffect(() => {
    if (!contract) return;

    console.log("Configurando listeners de eventos para:", contract.target);

    const onContributed = async (contributor, amount, newTotal, event) => {
      console.log("💰 Evento Contributed detectado!", { 
        contributor, 
        amount: amount.toString(), 
        newTotal: newTotal.toString(), 
        event 
      });

      // Atualizar total imediatamente
      setTotalWei(newTotal);
      console.log("Total atualizado para:", newTotal.toString());

      // Tentar extrair hash da transação com segurança
      const txHash = event?.log?.transactionHash || event?.transactionHash || event?.args?.txHash || "unknown";

      // Atualizar lista de eventos
      setEvents(prev => {
        // Verificar se já existe para evitar duplicatas
        if (prev.some(e => e.tx === txHash)) {
          console.log("Evento já existe, ignorando duplicata");
          return prev;
        }

        const newEvent = {
          type: 'contributed',
          tx: txHash,
          from: contributor,
          to: null,
          amount: amount,
          newTotal: newTotal
        };
        console.log("Novo evento adicionado:", newEvent);
        return [newEvent, ...prev];
      });

      // Se fui eu que contribuí, atualizar minha contribuição
      const currentAccount = account || (signer ? await signer.getAddress().catch(() => null) : null);
      if (currentAccount && contributor && contributor.toLowerCase() === currentAccount.toLowerCase()) {
        console.log("Atualizando minha contribuição...");
        await refreshSelf(contract);
      }
    };

    const onWithdrawn = async (to, amount, event) => {
      console.log("💸 Evento Withdrawn detectado!", { 
        to, 
        amount: amount.toString(), 
        event 
      });

      // IMPORTANTE: Quando há saque, a caixinha é fechada
      setClosed(true);
      console.log("Estado closed atualizado para true após evento de saque");

      // Tentar extrair hash da transação com segurança
      const txHash = event?.log?.transactionHash || event?.transactionHash || "unknown";

      // Adicionar evento de saque ao histórico
      setEvents(prev => {
        if (prev.some(e => e.tx === txHash)) {
          console.log("Evento já existe, ignorando duplicata");
          return prev;
        }

        const newEvent = {
          type: 'withdrawn',
          tx: txHash,
          from: null,
          to: to,
          amount: amount,
          newTotal: null
        };
        console.log("Novo evento de saque adicionado:", newEvent);
        return [newEvent, ...prev];
      });
    };

    const onClosed = () => {
      console.log("🔒 Evento Closed detectado!");
      setClosed(true);
    };

    // Inscrever nos eventos
    contract.on("Contributed", onContributed);
    contract.on("Withdrawn", onWithdrawn);
    contract.on("Closed", onClosed);

    // Limpar listeners ao desmontar
    return () => {
      contract.off("Contributed", onContributed);
      contract.off("Withdrawn", onWithdrawn);
      contract.off("Closed", onClosed);
    };
  }, [contract, account, signer]);

  async function doContribute() {
    try {
      if (!contract) throw new Error("Carregue o contrato");
      const value = ethers.parseEther(String(amountEth || "0"));
      if (value <= 0n) throw new Error("Valor inválido");
      setBusy(true);
      const tx = await contract.contribute({ value });
      setToast("Enviando contribuição…");
      const receipt = await tx.wait();
      console.log("Transação confirmada:", receipt.hash);
      setToast("Contribuição confirmada ✅");
      
      // Aguardar um pouco para garantir que o evento foi processado
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Forçar atualização completa de todos os dados
      console.log("Atualizando dados após contribuição...");
      await refreshAll(contract);
      
      // Aguardar mais um pouco e atualizar novamente para garantir
      setTimeout(async () => {
        if (contract) {
          console.log("Atualização final após contribuição...");
          await refreshAll(contract);
        }
      }, 2000);
      
    } catch (e) {
      console.error("Erro ao contribuir:", e);
      
      // Mensagens mais amigáveis para cancelamento
      if (e.code === 4001 || e.message?.includes("user rejected") || e.message?.includes("User rejected") || e.message?.includes("rejected")) {
        setToast("❌ Transação cancelada. Nenhuma alteração foi feita.");
      } else if (e.message?.includes("closed") || e.message?.includes("fechada")) {
        setToast("⚠️ Esta caixinha está encerrada e não aceita mais contribuições.");
      } else {
        setToast(e.message || "Falha ao contribuir. Tente novamente.");
      }
    } finally { 
      setBusy(false); 
    }
  }


  async function doWithdraw() {
    try {
      if (!contract) return;
      setBusy(true);
      const tx = await contract.withdraw();
      setToast("Processando saque…");
      const receipt = await tx.wait();
      console.log("Saque confirmado:", receipt.hash);
      
      // Atualizar closed imediatamente
      setClosed(true);
      console.log("Estado closed atualizado para true");
      
      // Aguardar um pouco para garantir que os eventos foram processados
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Forçar atualização completa para garantir que todos os dados estejam atualizados
      console.log("Atualizando dados após saque...");
      await refreshAll(contract);
      
      setToast("✅ Saque concluído! A caixinha foi encerrada com sucesso 🎉");
      
      // Atualizar novamente após um delay para garantir que tudo está sincronizado
      setTimeout(async () => {
        if (contract) {
          console.log("Atualização final após saque...");
          const closedStatus = await contract.closed();
          console.log("Status closed do contrato:", closedStatus);
          setClosed(closedStatus);
          await refreshAll(contract);
        }
      }, 2000);
      
    } catch (e) {
      console.error("Erro ao sacar:", e);
      
      // Mensagens mais amigáveis para cancelamento
      if (e.code === 4001 || e.message?.includes("user rejected") || e.message?.includes("User rejected") || e.message?.includes("rejected")) {
        setToast("❌ Transação cancelada. Os fundos permanecem na caixinha.");
      } else if (e.message?.includes("not organizer") || e.message?.includes("organizador")) {
        setToast("⚠️ Apenas o organizador pode sacar os fundos.");
      } else if (e.message?.includes("closed") || e.message?.includes("fechada")) {
        setToast("⚠️ Esta caixinha já foi encerrada.");
      } else if (e.message?.includes("Meta nao foi alcancada") || e.message?.includes("meta")) {
        setToast("⚠️ A meta ainda não foi atingida. Aguarde mais contribuições.");
      } else {
        setToast(e.message || "Falha ao sacar. Tente novamente.");
      }
    } finally { 
      setBusy(false); 
    }
  }

  useEffect(() => {
    (async () => {
      if (window.ethereum) {
        try {
          const prov = new ethers.BrowserProvider(window.ethereum);
          const accs = await prov.send("eth_accounts", []);
          if (accs.length) {
            const s = await prov.getSigner();
            const net = await prov.getNetwork();
            setProvider(prov); setSigner(s); setAccount(accs[0]); setChainId(net.chainId);
          }
        } catch { }
      }
    })();
  }, []);

  // Carregar contrato automaticamente quando carteira e caixinha estiverem prontas
  useEffect(() => {
    if (signer && caixinha?.enderecoContrato && !contract) {
      console.log("Tentando carregar contrato automaticamente...");
      attachContract();
    }
  }, [signer, caixinha, contract]);

  // Recarregar eventos quando o contrato e provider estiverem prontos (após refresh da página)
  // Usa uma ref para evitar múltiplas chamadas desnecessárias
  const eventsLoadedRef = useRef(false);
  
  useEffect(() => {
    if (contract && (provider || signer?.provider)) {
      // Se ainda não carregamos os eventos ou se o contrato mudou, carregar
      const contractAddress = contract.target;
      const lastLoadedAddress = eventsLoadedRef.current;
      
      if (!lastLoadedAddress || lastLoadedAddress !== contractAddress) {
        console.log("Contrato e provider prontos, recarregando eventos...");
        
        // Verificar e atualizar o estado closed do contrato imediatamente
        (async () => {
          try {
            const closedStatus = await contract.closed();
            console.log("Verificando status closed após reload:", closedStatus);
            
            // Verificar também se há eventos de saque no histórico
            // Se houver saque, a caixinha deve estar fechada
            const hasWithdrawnInHistory = events.some(e => e?.type === 'withdrawn');
            if (hasWithdrawnInHistory) {
              console.log("Evento de saque encontrado no histórico! Forçando closed = true");
              setClosed(true);
            } else if (closedStatus !== closed) {
              console.log("Atualizando estado closed para:", closedStatus);
              setClosed(closedStatus);
            }
          } catch (error) {
            console.warn("Erro ao verificar status closed:", error);
          }
        })();
        
        loadEvents(contract);
        eventsLoadedRef.current = contractAddress;
      }
    }
  }, [contract, provider, signer]);

  // Função para conectar MetaMask e carregar contrato
  async function connectAndLoadContract() {
    try {
      setToast("Conectando à MetaMask...");

      // Forçar conexão com MetaMask
      await onConnect();

      // Aguardar um pouco para garantir que a conexão foi estabelecida
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Tentar carregar o contrato
      if (caixinha?.enderecoContrato && signer) {
        setToast("Carregando contrato...");
        await attachContract();
      }
    } catch (error) {
      console.error("Erro ao conectar e carregar contrato:", error);
      setToast("Erro ao conectar: " + error.message);
    }
  }

  // Função para detectar se é contrato simulado
  function isSimulatedContract(caixinha) {
    // Verifica se tem txHash simulado
    const hasSimulatedTxHash = caixinha.txHash && caixinha.txHash.startsWith("0x") && caixinha.txHash.length === 66;

    // Verifica se o endereço parece ser gerado aleatoriamente
    const address = caixinha.enderecoContrato;
    const isRandomAddress = address && address.startsWith("0x") && address.length === 42;

    // Verifica se foi criado recentemente (últimas 24h)
    const createdAt = new Date(caixinha.dataCriacao);
    const isRecent = (Date.now() - createdAt.getTime()) < 24 * 60 * 60 * 1000;

    return hasSimulatedTxHash && isRandomAddress && isRecent;
  }

  // Função para criar dados simulados para contratos simulados
  function createSimulatedContractData(caixinha) {
    const simulatedData = {
      organizer: caixinha.organizador || "0x0000000000000000000000000000000000000000",
      goalWei: ethers.parseEther(caixinha.meta || "0"),
      closed: false,
      totalContributed: 0n,
      myContribution: 0n
    };

    console.log("Dados simulados criados:", {
      caixinhaOrganizador: caixinha.organizador,
      simulatedOrganizer: simulatedData.organizer,
      account: account
    });

    return simulatedData;
  }

  // Função para verificar se endereço é uma conta válida
  async function checkAddressType(address) {
    try {
      const code = await signer.provider.getCode(address);
      const balance = await signer.provider.getBalance(address);

      return {
        isContract: code !== "0x" && code.length > 4,
        isAccount: balance >= 0n, // Qualquer endereço pode ter saldo
        hasCode: code !== "0x",
        codeLength: code.length
      };
    } catch (error) {
      console.error("Erro ao verificar tipo de endereço:", error);
      return { isContract: false, isAccount: false, hasCode: false, codeLength: 0 };
    }
  }

  // Função para diagnosticar endereço do contrato
  async function diagnoseContractAddress() {
    if (!caixinha?.enderecoContrato || !signer) {
      setToast("Conecte a MetaMask primeiro");
      return;
    }

    try {
      setToast("Diagnosticando endereço...");

      const addressInfo = await checkAddressType(caixinha.enderecoContrato);

      console.log("Diagnóstico do endereço:", {
        address: caixinha.enderecoContrato,
        ...addressInfo
      });

      if (addressInfo.isContract) {
        setToast("✅ Endereço é um contrato válido");
      } else if (addressInfo.isAccount) {
        setToast("⚠️ Endereço é uma conta (não um contrato)");
      } else {
        setToast("❌ Endereço não é válido ou não existe");
      }

    } catch (error) {
      console.error("Erro no diagnóstico:", error);
      setToast("Erro ao diagnosticar endereço: " + error.message);
    }
  }

  // Função para testar a MetaMask
  async function testMetaMask() {
    try {
      setToast("Testando MetaMask...");

      if (!window.ethereum) {
        setToast("❌ MetaMask não encontrada");
        return;
      }

      // Testar se consegue acessar a MetaMask
      const accounts = await window.ethereum.request({
        method: 'eth_accounts'
      });

      if (accounts.length === 0) {
        setToast("⚠️ MetaMask instalada mas não conectada");
      } else {
        setToast(`✅ MetaMask funcionando! Contas: ${accounts.length}`);
      }

      // Testar rede atual
      const chainId = await window.ethereum.request({
        method: 'eth_chainId'
      });

      console.log("Teste MetaMask:", { accounts, chainId });

    } catch (error) {
      console.error("Erro no teste MetaMask:", error);
      setToast("❌ Erro na MetaMask: " + error.message);
    }
  }

  // Função para testar o contrato
  async function testContract() {
    if (!contract) {
      setToast("Carregue o contrato primeiro");
      return;
    }

    try {
      setToast("Testando contrato...");
      const [organizer, goalWei, closed, total] = await Promise.all([
        contract.organizer(),
        contract.goalWei(),
        contract.closed(),
        contract.getTotal()
      ]);

      console.log("Teste do contrato:", { organizer, goalWei, closed, total });
      setToast("✅ Contrato funcionando corretamente!");
    } catch (error) {
      console.error("Erro no teste do contrato:", error);
      setToast("❌ Erro no contrato: " + error.message);
    }
  }

  if (!caixinha) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">❌</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Caixinha não encontrada</h1>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
          >
            Voltar ao início
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="p-6 max-w-6xl mx-auto">
        {/* Header */}
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              {caixinha.nome || 'Caixinha Coletiva'} 💰
            </h1>
            <p className="text-sm text-gray-500">
              Código: <span className="font-mono font-bold">{caixinha.codigo}</span>
              {caixinha.senha && <span className="ml-2 text-green-600">🔒 Protegida</span>}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={onConnect} className="px-4 py-2 rounded-xl bg-black text-white">
              {account ? `${shortAddr(account)} · chain ${chainId}` : "Conectar carteira"}
            </button>
            <button onClick={() => ensureChain(SEPOLIA)} className="px-3 py-2 rounded-xl border">
              Trocar p/ Sepolia
            </button>
            <button onClick={() => navigate('/')} className="px-3 py-2 rounded-xl bg-gray-200 text-gray-700">
              Voltar
            </button>
          </div>
        </header>

        {/* Instruções de Conexão */}
        {!signer && (
          <section className="bg-blue-50 border border-blue-200 rounded-2xl p-5 shadow mb-6">
            <h2 className="font-semibold mb-2 text-blue-800">🔗 Conectar MetaMask</h2>
            <div className="text-sm text-blue-700 space-y-2">
              <p><strong>Para usar esta caixinha, você precisa:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Ter a extensão MetaMask instalada</li>
                <li>Estar conectado à rede Sepolia (Chain ID: {SEPOLIA})</li>
                <li>Ter Sepolia ETH para gas (obtenha em faucets)</li>
              </ul>
              <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-xs text-yellow-800">
                  <strong>⚠️ Se o popup não aparecer:</strong>
                </p>
                <ul className="text-xs text-yellow-700 mt-1 space-y-1">
                  <li>• Clique no ícone da MetaMask na barra do navegador</li>
                  <li>• Verifique se a extensão está ativa</li>
                  <li>• Use o botão "🔍 Testar MetaMask" para diagnosticar</li>
                  <li>• Recarregue a página se necessário</li>
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* Carregar Contrato */}
        <section className="bg-white rounded-2xl p-5 shadow mb-6">
          <h2 className="font-semibold mb-2">Contrato Blockchain</h2>

          {/* Informações do Endereço */}
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Endereço do Contrato:</p>
                <p className="font-mono text-sm">{caixinha.enderecoContrato}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Rede: Sepolia</p>
                <p className="text-xs text-gray-500">Chain ID: {SEPOLIA}</p>
              </div>
            </div>
          </div>
          <div className="flex gap-3 flex-col md:flex-row">
            <input
              className="flex-1 border rounded-xl px-4 py-2"
              value={caixinha.enderecoContrato}
              readOnly
            />
            <div className="flex gap-2">
              {!signer ? (
                <>
                  <button
                    onClick={connectAndLoadContract}
                    className="px-4 py-2 rounded-xl bg-orange-600 text-white hover:bg-orange-700"
                  >
                    🔗 Conectar MetaMask
                  </button>
                </>
              ) : (
                <button
                  onClick={attachContract}
                  disabled={!caixinha?.enderecoContrato}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {contract ? "✅ Contrato Carregado" : "Carregar Contrato"}
                </button>
              )}
            </div>
          </div>
          <div className="mt-2">
            {!signer && (
              <p className="text-xs text-amber-600">
                ⚠️ Conecte sua MetaMask para carregar o contrato
              </p>
            )}
            {signer && !contract && caixinha?.enderecoContrato && (
              <p className="text-xs text-blue-600">
                🔄 Carregando contrato automaticamente...
              </p>
            )}
            {contract && (
              <p className="text-xs text-green-600">
                ✅ Contrato carregado e funcionando
                {isSimulatedContract(caixinha) && (
                  <span className="ml-2 text-blue-600">(Simulado)</span>
                )}
              </p>
            )}
            {!caixinha?.enderecoContrato && (
              <p className="text-xs text-red-600">
                ❌ Nenhum contrato associado a esta caixinha
              </p>
            )}
            {signer && !isSepoliaNetwork(chainId) && (
              <p className="text-xs text-red-600">
                ❌ Rede incorreta. Conecte à Sepolia (Chain ID: {SEPOLIA})
              </p>
            )}
          </div>


        </section>

        {/* Status e Progresso */}
        <div className="grid md:grid-cols-2 gap-6 mb-6">
          <section className="bg-white rounded-2xl p-5 shadow">
            <h3 className="font-semibold mb-3">Status</h3>
            <div className="space-y-1 text-sm">
              <div>
                <span className="text-gray-500">Organizador:</span>
                <span className="font-mono ml-2">{shortAddr(organizer)}</span>
                {isOrganizer && <span className="text-emerald-700 text-xs ml-2">(você)</span>}
              </div>
              <div><span className="text-gray-500">Meta:</span> <b className="ml-2">{fmtWei(goalWei)}</b></div>
              <div><span className="text-gray-500">Total:</span> <b className="ml-2">{fmtWei(totalWei)}</b></div>
              <div><span className="text-gray-500">Sua contribuição:</span> <b className="ml-2">{fmtWei(myContribution)}</b></div>
              <div className="mt-2 flex items-center gap-2">
                <span className={`px-2 py-1 text-xs rounded-full ${closed ? "bg-gray-200" : (totalWei >= goalWei ? "bg-emerald-100" : "bg-amber-100")}`}>
                  {closed ? "Encerrada" : totalWei >= goalWei ? "Meta atingida" : "Arrecadando"}
                </span>
                {canWithdraw && <span className="text-xs text-emerald-700">Meta ok — você pode sacar</span>}
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl p-5 shadow">
            <h3 className="font-semibold mb-3">Progresso</h3>
            <div className="w-full h-4 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-emerald-600 transition-all duration-500 ease-out" 
                style={{ width: `${progress}%` }}
                key={`progress-${totalWei.toString()}`}
              />
            </div>
            <div className="flex justify-between items-center mt-1">
              <span className="text-xs text-gray-500">
                {fmtWei(totalWei)} / {fmtWei(goalWei)}
              </span>
              <span className="text-xs text-gray-500 font-semibold">{progress.toFixed(2)}%</span>
            </div>
          </section>
        </div>

        {/* Aviso quando caixinha está fechada (após saque) */}
        {closed && (
          <section className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-6 shadow-lg mb-6">
            <div className="flex items-start gap-4">
              <div className="text-4xl">🎉</div>
              <div className="flex-1">
                <h3 className="font-bold text-emerald-900 mb-2 text-lg">Caixinha Concluída e Encerrada!</h3>
                <p className="text-emerald-800 mb-2">
                  Parabéns! A caixinha atingiu a meta de <strong>{fmtWei(goalWei)}</strong> e os fundos foram sacados com sucesso.
                </p>
                <p className="text-emerald-800 mb-4">
                  Esta caixinha foi finalizada e não aceita mais contribuições ou operações. Veja o histórico completo de transações abaixo.
                </p>
                <div className="bg-white rounded-lg p-4 border border-emerald-200">
                  <p className="text-sm text-emerald-900 font-semibold mb-2">💡 Próximos passos:</p>
                  <p className="text-sm text-emerald-800 mb-3">
                    Se você precisa arrecadar mais fundos, considere criar uma nova caixinha.
                  </p>
                  <button
                    onClick={() => navigate('/criar')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
                  >
                    ➕ Criar Nova Caixinha
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Ações - Mostra se não está fechada e contrato está carregado */}
        {!closed && contract && (
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <section className="bg-white rounded-2xl p-5 shadow">
              <h3 className="font-semibold mb-3">Contribuir</h3>
              <div className="flex gap-3">
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={amountEth}
                  onChange={(e) => setAmountEth(e.target.value)}
                  disabled={totalWei >= goalWei && goalWei > 0n}
                  className="flex-1 border rounded-xl px-4 py-2 disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <button
                  disabled={!contract || busy || (totalWei >= goalWei && goalWei > 0n)}
                  onClick={doContribute}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Contribuir
                </button>
              </div>
              {totalWei >= goalWei && goalWei > 0n ? (
                <p className="text-xs text-emerald-600 mt-2">✅ Meta atingida! Não é mais possível contribuir.</p>
              ) : (
                <p className="text-xs text-gray-500 mt-2">Qualquer pessoa pode contribuir enquanto a caixinha estiver aberta.</p>
              )}
            </section>

            <section className="bg-white rounded-2xl p-5 shadow">
              <h3 className="font-semibold mb-3">Sacar (organizador)</h3>
              <button
                disabled={!canWithdraw || busy}
                onClick={doWithdraw}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Sacar tudo e encerrar
              </button>
              {totalWei >= goalWei && goalWei > 0n && isOrganizer ? (
                <p className="text-xs text-emerald-600 mt-2">✅ Meta atingida! Você pode sacar os fundos agora.</p>
              ) : (
                <p className="text-xs text-gray-500 mt-2">Disponível quando total ≥ meta e para o endereço do organizador.</p>
              )}
            </section>
          </div>
        )}

        {/* Histórico */}
        <section className="bg-white rounded-2xl p-5 shadow">
          <h3 className="font-semibold mb-3">Histórico de Transações</h3>
          {!events || events.length === 0 ? (
            <p className="text-sm text-gray-500">Sem transações registradas.</p>
          ) : (
            <div className="overflow-auto border rounded-xl max-h-72">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left p-2">Tipo</th>
                    <th className="text-left p-2">De/Para</th>
                    <th className="text-left p-2">Valor</th>
                    <th className="text-left p-2">Total após</th>
                    <th className="text-left p-2">Tx</th>
                  </tr>
                </thead>
                <tbody>
                  {events.filter(e => e && e.tx).map((e, i) => {
                    try {
                      // Compatibilidade com eventos antigos (sem type)
                      const eventType = e?.type || 'contributed';
                      const isWithdrawn = eventType === 'withdrawn';
                      const isContributed = eventType === 'contributed';
                      const amount = e?.amount || 0n;
                      const txHash = e?.tx || 'unknown';
                      
                      return (
                        <tr key={`${txHash}-${i}`} className={`odd:bg-white even:bg-gray-50 ${isWithdrawn ? 'bg-red-50' : ''}`}>
                          <td className="p-2">
                            {isContributed ? (
                              <span className="px-2 py-1 rounded-full bg-green-100 text-green-800 text-xs font-semibold">💰 Entrada</span>
                            ) : (
                              <span className="px-2 py-1 rounded-full bg-red-100 text-red-800 text-xs font-semibold">💸 Saída</span>
                            )}
                          </td>
                          <td className="p-2 font-mono text-xs">
                            {isContributed ? (
                              <span className="text-gray-600">De: {e?.from ? shortAddr(e.from) : 'N/A'}</span>
                            ) : (
                              <span className="text-gray-600">Para: {e?.to ? shortAddr(e.to) : 'N/A'}</span>
                            )}
                          </td>
                          <td className={`p-2 font-semibold ${isWithdrawn ? 'text-red-600' : 'text-green-600'}`}>
                            {isWithdrawn ? '-' : '+'}{fmtWei(amount)}
                          </td>
                          <td className="p-2">
                            {e?.newTotal !== null && e?.newTotal !== undefined ? fmtWei(e.newTotal) : '-'}
                          </td>
                          <td className="p-2 text-xs">
                            <a className="underline text-blue-600 hover:text-blue-800" href={getEtherscanUrl(txHash)} target="_blank" rel="noreferrer">
                              ver
                            </a>
                          </td>
                        </tr>
                      );
                    } catch (error) {
                      console.error("Erro ao renderizar evento:", error, e);
                      return null;
                    }
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3">
            <button onClick={() => refreshAll()} className="px-3 py-1.5 rounded-lg bg-black text-white text-sm hover:bg-gray-800">
              🔄 Atualizar
            </button>
          </div>
        </section>

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-black text-white px-4 py-2 rounded-2xl shadow">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
