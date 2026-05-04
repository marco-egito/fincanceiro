import re

# 1. Update ContasRepository.ts
file_repo = r'D:\GitHub\fincanceiro\src\services\db\ContasRepository.ts'
with open(file_repo, 'r', encoding='utf-8') as f:
    rcontent = f.read()

rcontent = rcontent.replace(
    '''  banco: string;
  saldoInicial?: number;
  cor?: string;''',
    '''  banco: string;
  agencia?: string;
  numeroConta?: string;
  saldoInicial?: number;
  cor?: string;'''
)

with open(file_repo, 'w', encoding='utf-8') as f:
    f.write(rcontent)


# 2. Update ConfiguracoesMain.tsx
file_ui = r'D:\GitHub\fincanceiro\src\pages\admin\ConfiguracoesMain.tsx'
with open(file_ui, 'r', encoding='utf-8') as f:
    uicontent = f.read()

# Add states
uicontent = uicontent.replace(
    '''  const [contaNome, setContaNome] = useState('');
  const [contaBanco, setContaBanco] = useState('');
  const [contaSaldo, setContaSaldo] = useState('');''',
    '''  const [contaNome, setContaNome] = useState('');
  const [contaBanco, setContaBanco] = useState('');
  const [contaAgencia, setContaAgencia] = useState('');
  const [contaNumero, setContaNumero] = useState('');
  const [contaSaldo, setContaSaldo] = useState('');'''
)

# OpenNewModal
uicontent = uicontent.replace(
    '''    setContaNome('');
    setContaBanco('');
    setContaSaldo('');''',
    '''    setContaNome('');
    setContaBanco('');
    setContaAgencia('');
    setContaNumero('');
    setContaSaldo('');'''
)

# OpenEditModal
uicontent = uicontent.replace(
    '''    setContaNome(c.nome);
    setContaBanco(c.banco);
    setContaSaldo(c.saldoInicial !== undefined ? c.saldoInicial.toString() : '');''',
    '''    setContaNome(c.nome);
    setContaBanco(c.banco);
    setContaAgencia(c.agencia || '');
    setContaNumero(c.numeroConta || '');
    setContaSaldo(c.saldoInicial !== undefined ? c.saldoInicial.toString() : '');'''
)

# handleSubmitConta
uicontent = uicontent.replace(
    '''      nome: contaNome,
      banco: contaBanco,
      saldoInicial: Number(contaSaldo) || 0,''',
    '''      nome: contaNome,
      banco: contaBanco,
      agencia: contaAgencia,
      numeroConta: contaNumero,
      saldoInicial: Number(contaSaldo) || 0,'''
)

# Render fields
uicontent = uicontent.replace(
    '''              <div>
                <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Saldo Inicial (R$)</label>
                <input type="number" step="0.01" value={contaSaldo} onChange={(e) => setContaSaldo(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="0,00" />
              </div>''',
    '''              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Agência</label>
                  <input type="text" value={contaAgencia} onChange={(e) => setContaAgencia(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="Ex: 0001" />
                </div>
                <div>
                  <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Número da Conta</label>
                  <input type="text" value={contaNumero} onChange={(e) => setContaNumero(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="Ex: 123456-7" />
                </div>
              </div>
              <div>
                <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Saldo Inicial (R$)</label>
                <input type="number" step="0.01" value={contaSaldo} onChange={(e) => setContaSaldo(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="0,00" />
              </div>'''
)

# Badge render display
uicontent = uicontent.replace(
    '''<span className="text-[11px] uppercase font-bold text-slate-500">{c.banco}</span>''',
    '''<span className="text-[11px] uppercase font-bold text-slate-500">{c.banco}</span>
                    {(c.agencia || c.numeroConta) && (
                       <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-[10px] font-mono">Ag: {c.agencia || '-'} | CC: {c.numeroConta || '-'}</span>
                    )}'''
)

with open(file_ui, 'w', encoding='utf-8') as f:
    f.write(uicontent)

print("Patch concluded successfully")
