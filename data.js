// Dados padrão do Quadro 6WLA (baseados nas fotos reais AB&B / Vale + Template Pull Plan Miro)

function createRealPhotoBoardData() {
  return {
    version: 1,
    title: "PLANEJAMENTO PUXADO — 6WLA",
    subtitle: "Projeto Dispositivos 45 & 46 • Alinhamento Multiempresas (AB&B / Vale)",
    companyMain: "AB&B",
    companySub: "ENGENHARIA",
    panelTitle: "PLANEJAMENTO PUXADO",
    customLogoDataUrl: "",
    pullBannerText: "TRABALHE DE TRÁS PARA FRENTE A PARTIR DO MARCO (PULL PLANNING)",
    options: {
      includeWeekends: false,
      showDiscAllWeeks: true,
      showPullLanes: true,
      showConnections: true,
      handwriting: false
    },
    companies: [
      { id: "c_abb", name: "AB&B Engenharia", short: "AB&B", color: "#fef08a", textColor: "#0f172a" },
      { id: "c_vale", name: "VALE", short: "VALE", color: "#93c5fd", textColor: "#0f172a" },
      { id: "c_fab", name: "Fabricante / Parceiros", short: "PARC", color: "#fed7aa", textColor: "#0f172a" }
    ],
    legends: [
      { id: "leg_abb", label: "PENDÊNCIA AB&B", color: "#fef08a", ownerDefault: "AB&B" },
      { id: "leg_vale", label: "PENDÊNCIA VALE", color: "#93c5fd", ownerDefault: "VALE" },
      { id: "leg_start", label: "INÍCIO ATIVIDADE", color: "#bef264", ownerDefault: "Campo" },
      { id: "leg_end", label: "TÉRMINO ATIVIDADE", color: "#f472b6", ownerDefault: "Campo" },
      { id: "leg_handoff", label: "HAND-OFF / ENTREGA", color: "#fdba74", ownerDefault: "Interface" },
      { id: "leg_constraint", label: "RESTRIÇÃO / BLOQUEIO", color: "#fca5a5", ownerDefault: "Crítico" }
    ],
    milestone: {
      title: "Conclusão Instalação Novos Dispositivos 45 & 46",
      date: "15/01/2027",
      bufferDays: 3,
      conditions: "11 plataformas retiradas; dispositivos antigos 45/46 desmontados; infraestrutura elétrica principal e secundária concluída; testes de bancada, PSSR e bloqueios NR-12 validados entre AB&B e Vale."
    },
    disciplines: [
      { id: "d1", name: "DESMONTAGEM E RETIRADA DAS 11 PLATAFORMAS", owner: "AB&B / Campo", color: "#fde047" },
      { id: "d2", name: "DESMONTAGEM DOS DISPOSITIVOS 45 e 46 E DE DISPOSITIVOS", owner: "Mecânica", color: "#fde047" },
      { id: "d3", name: "DESBASTES E ARREMATES", owner: "Vale / AB&B", color: "#fde047" },
      { id: "d4", name: "INSTALAÇÃO DO NOVO DISPOSITIVO 45 e 46", owner: "AB&B / Fabricante", color: "#fde047" },
      { id: "d5", name: "ELÉTRICA", owner: "Elétrica", color: "#fde047" },
      { id: "d6", name: "AUTOMAÇÃO", owner: "Automação", color: "#fde047" },
      { id: "d7", name: "GERAL / DOCUMENTAÇÃO", owner: "Engenharia / SSMA", color: "#fde047" },
      { id: "d8", name: "COMISSIONAMENTO / PSSR (EDITÁVEL)", owner: "AB&B + Vale", color: "#fef08a" }
    ],
    weeks: [
      {
        id: "w1",
        weekNumber: "49",
        refDate: "03/12/26",
        dates: { mon: "30/11", tue: "01/12", wed: "02/12", thu: "03/12", fri: "04/12", sat: "05/12", sun: "06/12" }
      },
      {
        id: "w2",
        weekNumber: "50",
        refDate: "10/12/26",
        dates: { mon: "07/12", tue: "08/12", wed: "09/12", thu: "10/12", fri: "11/12", sat: "12/12", sun: "13/12" }
      },
      {
        id: "w3",
        weekNumber: "51",
        refDate: "17/12/26",
        dates: { mon: "14/12", tue: "15/12", wed: "16/12", thu: "17/12", fri: "18/12", sat: "19/12", sun: "20/12" }
      },
      {
        id: "w4",
        weekNumber: "52",
        refDate: "24/12/26",
        dates: { mon: "21/12", tue: "22/12", wed: "23/12", thu: "24/12", fri: "25/12", sat: "26/12", sun: "27/12" }
      },
      {
        id: "w5",
        weekNumber: "01",
        refDate: "07/01/27",
        dates: { mon: "04/01", tue: "05/01", wed: "06/01", thu: "07/01", fri: "08/01", sat: "09/01", sun: "10/01" }
      },
      {
        id: "w6",
        weekNumber: "02",
        refDate: "14/01/27",
        dates: { mon: "11/01", tue: "12/01", wed: "13/01", thu: "14/01", fri: "15/01", sat: "16/01", sun: "17/01" }
      }
    ],
    notes: [
      // Semana 49
      { id: "n1", weekId: "w1", col: "mon", discId: "d1", legendId: "leg_abb", text: "PLANO DE TRABALHO DE DESMONTAGEM", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n2", weekId: "w1", col: "fri", discId: "d2", legendId: "leg_abb", text: "Treinamento externo Ponte Rolante", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n3", weekId: "w1", col: "mon", discId: "d4", legendId: "leg_abb", text: "ENVIO DO PLANO DE TRABALHO", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n4", weekId: "w1", col: "mon", discId: "d4", legendId: "leg_vale", text: "REUNIÃO PSSR", owner: "VALE", status: "planned", flag: "", obs: "Alinhamento PSSR conjunto" },
      { id: "n5", weekId: "w1", col: "tue", discId: "d4", legendId: "leg_abb", text: "CONTRATAÇÃO EMPRESA FABRICANTE", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n6", weekId: "w1", col: "tue", discId: "d7", legendId: "leg_abb", text: "INÍCIO EMISSÃO RDO'S", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n7", weekId: "w1", col: "wed", discId: "d7", legendId: "leg_abb", text: "EMISSÃO DOS ÚLTIMOS PROJETOS", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n8", weekId: "w1", col: "fri", discId: "d7", legendId: "leg_abb", text: "APROVAÇÃO CRONOGRAMA DETALHADO", owner: "AB&B", status: "planned", flag: "APROVAÇÃO", obs: "" },

      // Semana 50
      { id: "n9", weekId: "w2", col: "wed", discId: "d2", legendId: "leg_abb", text: "ART DA ATIVIDADE", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n10", weekId: "w2", col: "thu", discId: "d2", legendId: "leg_vale", text: "DEFINIÇÃO DESCARTE", owner: "VALE", status: "planned", flag: "", obs: "" },
      { id: "n11", weekId: "w2", col: "fri", discId: "d2", legendId: "leg_vale", text: "PLANO DE TRABALHO APROVADO", owner: "VALE", status: "planned", flag: "APROVAÇÃO", obs: "" },
      { id: "n12", weekId: "w2", col: "fri", discId: "d2", legendId: "leg_abb", text: "Conteúdo avançado", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n13", weekId: "w2", col: "fri", discId: "d2", legendId: "leg_abb", text: "DISPOSITIVO DE TRAVA MECÂNICA", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n14", weekId: "w2", col: "fri", discId: "d2", legendId: "leg_abb", text: "ART DA ATIVIDADE", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n15", weekId: "w2", col: "fri", discId: "d2", legendId: "leg_abb", text: "MATERIAL P/ ATIVIDADE DESBASTE", owner: "AB&B", status: "planned", flag: "", obs: "" },

      { id: "n16", weekId: "w2", col: "mon", discId: "d3", legendId: "leg_vale", text: "TREINAMENTO PRO PONTE ROLANTE", owner: "VALE", status: "planned", flag: "", obs: "" },
      { id: "n17", weekId: "w2", col: "tue", discId: "d3", legendId: "leg_vale", text: "LIBERAR ENTRADA AB&B PARADA 01 DISPOSITIVO", owner: "VALE", status: "planned", flag: "", obs: "" },
      { id: "n18", weekId: "w2", col: "wed", discId: "d3", legendId: "leg_vale", text: "CHECAR NECESSIDADE BLOQUEIO ELEVAÇÃO", owner: "VALE", status: "planned", flag: "", obs: "" },
      { id: "n19", weekId: "w2", col: "thu", discId: "d3", legendId: "leg_vale", text: "DISPOSITIVO PROTEÇÃO NR-12", owner: "VALE", status: "planned", flag: "", obs: "" },

      { id: "n20", weekId: "w2", col: "mon", discId: "d5", legendId: "leg_abb", text: "VALIDAÇÃO DO MATERIAL DE ANDAIME", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n21", weekId: "w2", col: "thu", discId: "d6", legendId: "leg_abb", text: "PROFISSIONAL DE AUTOMAÇÃO", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n22", weekId: "w2", col: "fri", discId: "d7", legendId: "leg_vale", text: "APROVAÇÃO CRONOGRAMA DETALHADO", owner: "VALE", status: "planned", flag: "APROVAÇÃO", obs: "" },

      // Semana 51
      { id: "n23", weekId: "w3", col: "mon", discId: "d1", legendId: "leg_start", text: "RETIRADA DAS PLATAFORMAS EXISTENTES - INÍCIO", owner: "Campo", status: "planned", flag: "INÍCIO", obs: "" },
      { id: "n24", weekId: "w3", col: "mon", discId: "d3", legendId: "leg_vale", text: "BLOQUEIO ELÉTRICO", owner: "VALE", status: "planned", flag: "", obs: "" },
      { id: "n25", weekId: "w3", col: "mon", discId: "d3", legendId: "leg_vale", text: "MECÂNICO", owner: "VALE", status: "planned", flag: "", obs: "" },
      { id: "n26", weekId: "w3", col: "tue", discId: "d3", legendId: "leg_vale", text: "CONFIRMAÇÃO DO DISCO PRIORIZADO", owner: "VALE", status: "planned", flag: "", obs: "" },
      { id: "n27", weekId: "w3", col: "mon", discId: "d6", legendId: "leg_abb", text: "ART DA ATIVIDADE", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n28", weekId: "w3", col: "wed", discId: "d6", legendId: "leg_vale", text: "PLANO DE TRABALHO APROVADO", owner: "VALE", status: "planned", flag: "APROVAÇÃO", obs: "" },
      { id: "n29", weekId: "w3", col: "fri", discId: "d6", legendId: "leg_abb", text: "PROJETOS ANDAIME", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n30", weekId: "w3", col: "fri", discId: "d7", legendId: "leg_vale", text: "ALINHAMENTO X EXPECTATIVA AUTOMAÇÃO DISPOSITIVO", owner: "VALE", status: "planned", flag: "", obs: "" },

      // Semana 52
      { id: "n31", weekId: "w4", col: "wed", discId: "d1", legendId: "leg_end", text: "RETIRADA DAS PLATAFORMAS EXISTENTES - TÉRMINO", owner: "Campo", status: "planned", flag: "TÉRMINO", obs: "" },
      { id: "n32", weekId: "w4", col: "wed", discId: "d4", legendId: "leg_abb", text: "PREPARAÇÃO PRÉVIA ATIVIDADE QUENTE", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n33", weekId: "w4", col: "mon", discId: "d5", legendId: "leg_start", text: "MONT. ANDAIME P/ INFRAESTRUTURA ELÉTRICA RAMAL PRINCIPAL - INÍCIO", owner: "Elétrica", status: "planned", flag: "INÍCIO", obs: "" },

      // Semana 01
      { id: "n34", weekId: "w5", col: "fri", discId: "d2", legendId: "leg_abb", text: "INSTALAÇÃO DA ESTRUTURA P/ REMOÇÃO CHAPA P/ PROTEÇÃO DOS DISCOS", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n35", weekId: "w5", col: "thu", discId: "d4", legendId: "leg_abb", text: "CONCLUSÃO TESTES DE BANCADA", owner: "AB&B", status: "planned", flag: "", obs: "" },
      { id: "n36", weekId: "w5", col: "fri", discId: "d4", legendId: "leg_abb", text: "CHEGADA DOS 02 NOVOS DISPOSITIVOS DAS AÇÕES PSSR", owner: "AB&B", status: "planned", flag: "ENTREGA", obs: "" },
      { id: "n37", weekId: "w5", col: "mon", discId: "d5", legendId: "leg_end", text: "MONT. ANDAIME P/ INFRAESTRUTURA ELÉTRICA RAMAL PRINCIPAL - TÉRMINO", owner: "Elétrica", status: "planned", flag: "TÉRMINO", obs: "" },
      { id: "n38", weekId: "w5", col: "tue", discId: "d5", legendId: "leg_start", text: "MONTAGEM INFRAESTRUTURA PRINCIPAL ELÉTRICA - INÍCIO", owner: "Elétrica", status: "planned", flag: "INÍCIO", obs: "" },

      // Semana 02
      { id: "n39", weekId: "w6", col: "tue", discId: "d2", legendId: "leg_start", text: "DESMONTAGEM DO DISPOSITIVO - INÍCIO", owner: "Campo", status: "planned", flag: "INÍCIO", obs: "" },
      { id: "n40", weekId: "w6", col: "thu", discId: "d2", legendId: "leg_end", text: "DESMONTAGEM DO DISPOSITIVO - TÉRMINO", owner: "Campo", status: "planned", flag: "TÉRMINO", obs: "" },
      { id: "n41", weekId: "w6", col: "wed", discId: "d5", legendId: "leg_end", text: "MONTAGEM INFRAESTRUTURA PRINCIPAL ELÉTRICA - TÉRMINO", owner: "Elétrica", status: "planned", flag: "TÉRMINO", obs: "" },
      { id: "n42", weekId: "w6", col: "thu", discId: "d5", legendId: "leg_start", text: "MONTAGEM INFRAESTRUTURA ELÉTRICA RAMAL SECUNDÁRIO DP 45, DP 46 - INÍCIO", owner: "Elétrica", status: "planned", flag: "INÍCIO", obs: "" },

      // Exemplos nas faixas Pull Plan (Hand-offs & Restrições)
      { id: "n43", weekId: "w2", col: "fri", discId: "__handoffs__", legendId: "leg_handoff", text: "HAND-OFF: Planos aprovados liberam início em campo na Sem 51", owner: "AB&B → VALE", status: "planned", flag: "ENTREGA", obs: "" },
      {
        id: "n44",
        weekId: "w3",
        col: "mon",
        discId: "__constraints__",
        legendId: "leg_constraint",
        text: "RESTRIÇÃO: Liberação de Bloqueio Elétrico/Mecânico antes da retirada",
        owner: "VALE",
        status: "constraint",
        isConstraint: true,
        flag: "",
        obs: "Crítico para entrada em área",
        constraintData: {
          mappedDate: "2026-12-01",
          action: "Emitir matriz de bloqueio LOTO e validar chaves de energia zero com operação Vale",
          dueDate: "2026-12-11",
          originalDueDate: "2026-12-11",
          resolvedDate: "",
          resolutionObs: "",
          history: []
        }
      },
      { id: "n45", weekId: "w5", col: "fri", discId: "__handoffs__", legendId: "leg_handoff", text: "HAND-OFF: Chegada novos dispositivos libera instalação na Sem 02+", owner: "Fabricante", status: "planned", flag: "ENTREGA", obs: "" }
    ],
    archivedConstraints: [],
    activityLog: [],
    connections: [
      { id: "c1", fromId: "n1", toId: "n23", label: "Libera início" },
      { id: "c2", fromId: "n23", toId: "n31", label: "Sequência" },
      { id: "c3", fromId: "n33", toId: "n37", label: "Andaimes" },
      { id: "c4", fromId: "n37", toId: "n38", label: "Libera elétrica" },
      { id: "c5", fromId: "n38", toId: "n41", label: "Ramal principal" },
      { id: "c6", fromId: "n41", toId: "n42", label: "Ramal secundário" }
    ]
  };
}

function createBlankBoardData() {
  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  const fmtFull = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(-2)}`;

  // Próxima segunda-feira a partir de hoje
  const now = new Date();
  const day = now.getDay();
  const diffToMon = (day === 0 ? 1 : 1 - day);
  const baseMon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);

  const weeks = [];
  for (let i = 0; i < 6; i++) {
    const wMon = new Date(baseMon);
    wMon.setDate(baseMon.getDate() + i * 7);
    const getD = (offset) => {
      const d = new Date(wMon);
      d.setDate(wMon.getDate() + offset);
      return d;
    };
    // ISO week approx
    const tmp = new Date(Date.UTC(wMon.getFullYear(), wMon.getMonth(), wMon.getDate()));
    tmp.setUTCDate(tmp.getUTCDate() + 4 - (tmp.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);

    weeks.push({
      id: `w${i + 1}`,
      weekNumber: pad(weekNo),
      refDate: fmtFull(getD(3)),
      dates: {
        mon: fmt(getD(0)),
        tue: fmt(getD(1)),
        wed: fmt(getD(2)),
        thu: fmt(getD(3)),
        fri: fmt(getD(4)),
        sat: fmt(getD(5)),
        sun: fmt(getD(6))
      }
    });
  }

  return {
    version: 1,
    title: "NOVO QUADRO 6WLA — PLANEJAMENTO PUXADO",
    subtitle: "Reunião de Alinhamento Semanal entre Equipes",
    companyMain: "EMPRESA A",
    companySub: "ENGENHARIA",
    panelTitle: "PLANEJAMENTO PUXADO",
    customLogoDataUrl: "",
    pullBannerText: "TRABALHE DE TRÁS PARA FRENTE A PARTIR DO MARCO (PULL PLANNING)",
    options: {
      includeWeekends: false,
      showDiscAllWeeks: true,
      showPullLanes: true,
      showConnections: true,
      handwriting: false
    },
    companies: [
      { id: "c1", name: "Empresa A", short: "EMP A", color: "#fef08a", textColor: "#0f172a" },
      { id: "c2", name: "Cliente / Empresa B", short: "EMP B", color: "#93c5fd", textColor: "#0f172a" }
    ],
    legends: [
      { id: "leg_abb", label: "PENDÊNCIA EMPRESA A", color: "#fef08a", ownerDefault: "Empresa A" },
      { id: "leg_vale", label: "PENDÊNCIA CLIENTE", color: "#93c5fd", ownerDefault: "Cliente" },
      { id: "leg_start", label: "INÍCIO ATIVIDADE", color: "#bef264", ownerDefault: "Campo" },
      { id: "leg_end", label: "TÉRMINO ATIVIDADE", color: "#f472b6", ownerDefault: "Campo" },
      { id: "leg_handoff", label: "HAND-OFF / ENTREGA", color: "#fdba74", ownerDefault: "Interface" },
      { id: "leg_constraint", label: "RESTRIÇÃO / BLOQUEIO", color: "#fca5a5", ownerDefault: "Crítico" }
    ],
    milestone: {
      title: "Marco Principal do Projeto",
      date: fmtFull(new Date(baseMon.getTime() + 39 * 86400000)),
      bufferDays: 2,
      conditions: "Defina aqui os critérios de entrega acordados entre todas as equipes."
    },
    disciplines: [
      { id: "d1", name: "CIVIL / ESTRUTURA", owner: "Equipe Civil", color: "#fde047" },
      { id: "d2", name: "MECÂNICA / MONTAGEM", owner: "Mecânica", color: "#fde047" },
      { id: "d3", name: "ELÉTRICA", owner: "Elétrica", color: "#fde047" },
      { id: "d4", name: "AUTOMAÇÃO / INSTRUMENTAÇÃO", owner: "Automação", color: "#fde047" },
      { id: "d5", name: "SSMA / DOCUMENTAÇÃO", owner: "SSMA", color: "#fde047" },
      { id: "d6", name: "COMISSIONAMENTO", owner: "Comissionamento", color: "#fef08a" }
    ],
    weeks,
    notes: [],
    archivedConstraints: [],
    activityLog: [],
    connections: []
  };
}
