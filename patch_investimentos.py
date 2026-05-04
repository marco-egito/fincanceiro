import re

file_path = r'D:\GitHub\fincanceiro\src\pages\Investimentos.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    c = f.read()

# 1. Imports
if "import { collection, getDocs } from 'firebase/firestore';" not in c:
    c = c.replace("import { useAuth } from '../context/AuthContext';", "import { useAuth } from '../context/AuthContext';\nimport { collection, getDocs } from 'firebase/firestore';\nimport { db } from '../firebase';")

# 2. State & Auto-fills
if "setPrecosCache" not in c:
    state_search = "const [isVendaModalOpen, setVendaModalOpen] = useState(false);"
    state_replace = '''const [isVendaModalOpen, setVendaModalOpen] = useState(false);
  const [precosCache, setPrecosCache] = useState<Record<string, number>>({});

  useEffect(() => {
     if (formEvento.ticker) {
         let t = formEvento.ticker.toUpperCase();
         setFormEvento(prev => ({...prev, tipo: t.endsWith('11') ? 'rendimento' : 'dividendos'}));
     }
  }, [formEvento.ticker]);

  useEffect(() => {
     if (formAporte.ticker) {
         let t = formAporte.ticker.toUpperCase();
         if(t.endsWith('11')) setFormAporte(prev => ({...prev, tipo: 'FII'}));
         else if (t.match(/[A-Z]{4}[3461]/)) setFormAporte(prev => ({...prev, tipo: 'Renda Variável'}));
     }
  }, [formAporte.ticker]);'''
    c = c.replace(state_search, state_replace)

# 3. UseEffect fetchPrecos
if "fetchPrecos" not in c:
    repo_search = "famRepo.getConnectedMembersDetails().then(m => setMembros(m));"
    repo_replace = '''famRepo.getConnectedMembersDetails().then(m => setMembros(m));

    const fetchPrecos = async () => {
      try {
         const snap = await getDocs(collection(db, 'precos_cache'));
         const cache: Record<string, number> = {};
         snap.forEach(doc => {
            if (doc.data().preco) cache[doc.id] = doc.data().preco;
         });
         setPrecosCache(cache);
      } catch (err) {}
    }
    fetchPrecos();'''
    c = c.replace(repo_search, repo_replace)

# 4. Carteira reducer
if "precoAtual: precosCache[inv.ticker]" not in c:
    c = c.replace(
        "precoAtual: 0",
        "precoAtual: precosCache[inv.ticker] || 0"
    )

# 5. Render PrecoAtual
c = c.replace(
    '<td className="px-4 py-3 font-bold text-blue-600">-</td>',
    '<td className="px-4 py-3 font-bold text-blue-600">{item.precoAtual ? `R$ ${item.precoAtual.toFixed(2)}` : \'...\'}</td>'
)

# 6. Remove "Minha Carteira"
c = c.replace(
    "<option value={currentUser?.uid || ''}>Minha Carteira</option>\n",
    ""
)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(c)

print("Patch applied")
