interface RelatorioData {
  mes: string;
  ano: string;
  totalReceitas: number;
  totalDespesas: number;
  balanco: number;
  totalPendentes: number;
  percentualCusto: number;
  compGastosData: any[];
  cartoesAnaliseData: any[];
  partFamiliarData: any[];
  insight: any;
  userName: string;
}

export function gerarRelatorioPDF(data: RelatorioData) {
  const iframeId = 'print-relatorio-iframe';
  let iframe = document.getElementById(iframeId) as HTMLIFrameElement;
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = iframeId;
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);
  }

  const formatBRL = (val: number) => `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const mesExtenso = getMesExtenso(data.mes);

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Relatório Financeiro - ${mesExtenso} de ${data.ano}</title>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;800;900&display=swap" rel="stylesheet">
      <style>
        @page {
          size: A4;
          margin: 15mm;
        }
        body {
          font-family: 'Inter', sans-serif;
          color: #1e293b;
          background: #ffffff;
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 2px solid #f1f5f9;
          padding-bottom: 20px;
          margin-bottom: 25px;
        }
        .logo-area h1 {
          font-size: 24px;
          font-weight: 900;
          color: #0f172a;
          margin: 0;
          letter-spacing: -0.05em;
        }
        .logo-area h1 span {
          color: #ef4444;
        }
        .logo-area p {
          font-size: 11px;
          font-weight: 700;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin: 4px 0 0 0;
        }
        .period-area {
          text-align: right;
        }
        .period-area h2 {
          font-size: 18px;
          font-weight: 800;
          color: #3b82f6;
          margin: 0;
        }
        .period-area p {
          font-size: 12px;
          color: #64748b;
          margin: 4px 0 0 0;
        }
        .summary-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 15px;
          margin-bottom: 25px;
        }
        .card {
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 15px;
          background: #f8fafc;
        }
        .card.receitas { border-left: 4px solid #10b981; }
        .card.despesas { border-left: 4px solid #ef4444; }
        .card.saldo { border-left: 4px solid #3b82f6; }
        .card.pendentes { border-left: 4px solid #f97316; }
        .card-title {
          font-size: 9px;
          font-weight: 800;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin: 0 0 8px 0;
        }
        .card-value {
          font-size: 16px;
          font-weight: 900;
          color: #0f172a;
          margin: 0;
          letter-spacing: -0.02em;
        }
        .two-column {
          display: grid;
          grid-template-columns: 1.2fr 0.8fr;
          gap: 20px;
          margin-bottom: 25px;
        }
        .section-title {
          font-size: 14px;
          font-weight: 800;
          color: #334155;
          margin-top: 0;
          margin-bottom: 15px;
          display: flex;
          align-items: center;
          gap: 8px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .table-container {
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          overflow: hidden;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        th {
          background: #f1f5f9;
          font-size: 10px;
          font-weight: 800;
          color: #475569;
          text-transform: uppercase;
          padding: 10px 15px;
        }
        td {
          padding: 10px 15px;
          font-size: 12px;
          color: #334155;
          border-bottom: 1px solid #f1f5f9;
        }
        .progress-bar-container {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .progress-bg {
          flex: 1;
          height: 6px;
          background: #e2e8f0;
          border-radius: 3px;
          overflow: hidden;
        }
        .progress-fill {
          height: 100%;
          border-radius: 3px;
        }
        .insight-box {
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 15px;
          margin-bottom: 25px;
          display: flex;
          align-items: center;
          gap: 15px;
        }
        .insight-box.blue { background: #eff6ff; border-color: #bfdbfe; }
        .insight-box.red { background: #fef2f2; border-color: #fca5a5; }
        .insight-box.emerald { background: #ecfdf5; border-color: #a7f3d0; }
        .insight-box.purple { background: #faf5ff; border-color: #e9d5ff; }
        .insight-icon {
          font-size: 20px;
          flex-shrink: 0;
        }
        .insight-content h4 {
          margin: 0 0 4px 0;
          font-size: 12px;
          font-weight: 800;
          color: #1e293b;
        }
        .insight-content p {
          margin: 0;
          font-size: 12px;
          font-weight: 500;
          color: #475569;
          line-height: 1.4;
        }
        .footer {
          margin-top: 40px;
          border-top: 1px dashed #cbd5e1;
          padding-top: 15px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 10px;
          color: #94a3b8;
          font-weight: 500;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo-area">
          <h1>Financeiro<span>Pro</span></h1>
          <p>Gestão Inteligente Integrada</p>
        </div>
        <div class="period-area">
          <h2>Relatório Mensal</h2>
          <p>${mesExtenso} de ${data.ano} • Por ${data.userName}</p>
        </div>
      </div>

      <div class="summary-grid">
        <div class="card receitas">
          <p class="card-title">Receitas</p>
          <p class="card-value">${formatBRL(data.totalReceitas)}</p>
        </div>
        <div class="card despesas">
          <p class="card-title">Despesas</p>
          <p class="card-value">${formatBRL(data.totalDespesas)}</p>
        </div>
        <div class="card saldo">
          <p class="card-title">Saldo Líquido</p>
          <p class="card-value">${formatBRL(data.balanco)}</p>
        </div>
        <div class="card pendentes">
          <p class="card-title">Faturas / Aberto</p>
          <p class="card-value">${formatBRL(data.totalPendentes)}</p>
        </div>
      </div>

      <div class="insight-box ${data.insight.tone}">
        <div class="insight-icon">💡</div>
        <div class="insight-content">
          <h4>${data.insight.title || 'Resumo do Assistente'}</h4>
          <p>${data.insight.text}</p>
        </div>
      </div>

      <div class="two-column">
        <div>
          <h3 class="section-title">Composição de Gastos por Categoria</h3>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th>Total</th>
                  <th>Proporção (%)</th>
                </tr>
              </thead>
              <tbody>
                ${data.compGastosData.map((item: any) => {
                  const pct = data.totalDespesas > 0 ? (item.value / data.totalDespesas) * 100 : 0;
                  if (item.key === 'none') {
                    return `<tr><td colspan="3" style="text-align:center;color:#94a3b8;padding: 15px;">Nenhum gasto registrado</td></tr>`;
                  }
                  return `
                    <tr>
                      <td style="font-weight: 700;">${item.name}</td>
                      <td style="font-weight: 800;">${formatBRL(item.value)}</td>
                      <td>
                        <div class="progress-bar-container">
                          <span style="font-weight:700; width: 45px;">${pct.toFixed(1)}%</span>
                          <div class="progress-bg">
                            <div class="progress-fill" style="width: ${pct}%; background-color: ${item.color || '#3b82f6'};"></div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 class="section-title">Uso de Cartões</h3>
          <div class="table-container" style="margin-bottom: 20px;">
            <table>
              <thead>
                <tr>
                  <th>Cartão</th>
                  <th>Utilizado / Limite</th>
                </tr>
              </thead>
              <tbody>
                ${data.cartoesAnaliseData.length === 0 ? `
                  <tr><td colspan="2" style="text-align:center;color:#94a3b8;padding: 15px;">Nenhum cartão com despesas</td></tr>
                ` : data.cartoesAnaliseData.map((item: any) => {
                  return `
                    <tr>
                      <td>
                        <div style="font-weight: 700;">${item.name}</div>
                        <div style="font-size: 10px; color: #94a3b8; font-weight:700;">${item.porcentagem.toFixed(0)}% utilizado</div>
                      </td>
                      <td style="font-weight: 800; text-align: right;">
                        ${formatBRL(item.valor)} <span style="font-size:10px; color:#94a3b8; font-weight:500;">/ ${formatBRL(item.limite)}</span>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          ${data.partFamiliarData.length > 0 && data.partFamiliarData[0].userId !== 'none' ? `
            <h3 class="section-title" style="margin-top: 20px;">Distribuição Familiar</h3>
            <div class="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Membro</th>
                    <th>Total Gasto</th>
                  </tr>
                </thead>
                <tbody>
                  ${data.partFamiliarData.map((item: any) => {
                    return `
                      <tr>
                        <td style="font-weight: 700;">${item.name}</td>
                        <td style="font-weight: 800;">${formatBRL(item.value)}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="footer">
        <div>Relatório gerado automaticamente por Financeiro Pro em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
        <div>financeiro.marco-apps-hub.web.app</div>
      </div>
    </body>
    </html>
  `;

  const docWrite = iframe.contentWindow?.document || iframe.contentDocument;
  if (docWrite) {
    docWrite.open();
    docWrite.write(html);
    docWrite.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 500);
  }
}

function getMesExtenso(mesNum: string): string {
  const meses: Record<string, string> = {
    '01': 'Janeiro',
    '02': 'Fevereiro',
    '03': 'Março',
    '04': 'Abril',
    '05': 'Maio',
    '06': 'Junho',
    '07': 'Julho',
    '08': 'Agosto',
    '09': 'Setembro',
    '10': 'Outubro',
    '11': 'Novembro',
    '12': 'Dezembro',
    'all': 'Ano Completo'
  };
  return meses[mesNum] || mesNum;
}
