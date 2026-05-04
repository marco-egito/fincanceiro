import re

file_ui = r'D:\GitHub\fincanceiro\src\pages\admin\ConfiguracoesMain.tsx'
with open(file_ui, 'r', encoding='utf-8') as f:
    uicontent = f.read()

# 1. Imports
if "import { parseBancario" not in uicontent:
    uicontent = uicontent.replace(
        "import { CartoesRepository, Cartao } from '../../services/db/CartoesRepository';",
        "import { CartoesRepository, Cartao } from '../../services/db/CartoesRepository';\nimport { parseBancario, TransacaoImportada } from '../../utils/ofxParser';\nimport { ImportadorModal } from '../../components/ImportadorModal';"
    )

# 2. State addition
if "const [parsedData" not in uicontent:
    uicontent = uicontent.replace(
        "const [contaSaldo, setContaSaldo] = useState('');",
        "const [contaSaldo, setContaSaldo] = useState('');\n  const [parsedData, setParsedData] = useState<TransacaoImportada[] | null>(null);"
    )

# 3. handleFileUpload
search_handle = '''  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
     // TODO: Lógica de OFX/CSV upload será feita aqui em iteração posterior
     if (e.target.files && e.target.files[0]) {
        toast.success(`Arquivo ${e.target.files[0].name} selecionado. Implementação do leitor de OFX em breve.`);
        // clean input
        e.target.value = '';
     }
  };'''

replace_handle = '''  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
     if (e.target.files && e.target.files[0]) {
        try {
           const file = e.target.files[0];
           const trans = await parseBancario(file);
           setParsedData(trans);
        } catch(err: any) {
           toast.error(err.message || 'Erro ao ler arquivo.');
        }
        e.target.value = '';
     }
  };'''
if search_handle in uicontent:
    uicontent = uicontent.replace(search_handle, replace_handle)

# 4. Render ImportadorModal
if "<ImportadorModal" not in uicontent:
    uicontent = uicontent.replace(
        '''    </div>
  );
};

// =========================================================================
// MAIN COMPONENT
// =========================================================================''',
        '''      {parsedData && (
        <ImportadorModal 
            transacoes={parsedData} 
            onClose={() => setParsedData(null)} 
            onImportComplete={() => {
               setParsedData(null);
               toast.success("Tudo certo! Verifique suas telas financeiras.");
            }} 
        />
      )}
    </div>
  );
};

// =========================================================================
// MAIN COMPONENT // ========================================================================='''
    )

with open(file_ui, 'w', encoding='utf-8') as f:
    f.write(uicontent)

print("Patch config concluded successfully")
