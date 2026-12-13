# MULTIMOORA-Sort · CIn-UFPE

Aplicação web que replica e estende o **MULTIMOORA-Sort**, método de classificação multicritério ordenada proposto em:

> Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). *MULTIMOORA-Sort: A multi-criteria sorting framework integrating criteria interactions, explanations, and preference disaggregation.* Computers & Industrial Engineering, 211, 111598. **[doi:10.1016/j.cie.2025.111598](https://doi.org/10.1016/j.cie.2025.111598)**

Trabalho da disciplina CIN0192 Sistemas de Apoio à Decisão (CIn-UFPE, Prof. Adiel Almeida Filho). Repositório da disciplina: <https://github.com/adielfilho/SAD>.

**Equipe:** Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena

| | |
| --- | --- |
| Aplicação | `https://<projeto>.vercel.app` (preencher após o deploy) |
| API e documentação interativa | `https://<servico>.onrender.com/docs` (preencher após o deploy) |

## O que o sistema faz

- Entrada de critérios (benefício ou custo, peso, domínio), alternativas, classes e perfis, por tabelas editáveis ou CSV.
- Classificação por Sort-B (perfis-limite) ou Sort-C (perfis centrais), com δ em escala comum ou literal.
- Extensão da equipe: regra **par a par**, que compara cada alternativa com cada perfil isoladamente.
- Régua de dominância δ, caixas por classe, ranking, explicação por alternativa, matriz de dominância e cálculo passo a passo.
- Robustez: teste de reversão (remover cada alternativa, incluir ideal e anti-ideal) e sensibilidade ao deslocamento dos perfis.
- Contrafactual: menor mudança num único critério que leva a alternativa à classe melhor vizinha.
- Exportação do **Relatório completo** em PDF e de resultados e dados de entrada em CSV.
- Temas claro, escuro e alto contraste; identidade visual do CIn-UFPE.

## Estrutura

```
backend/     FastAPI: motor do método (app/engine.py), API, CSV, PDF e testes
frontend/    Next.js (App Router, TypeScript): páginas, componentes e cliente da API
exemplos/    CSVs de exemplo (hospitais dos slides e um caso fictício de startups)
prototipo/   motor JavaScript do protótipo validado, referência para os testes de paridade
```

O cálculo acontece só no backend. O frontend coleta os dados, chama a API e desenha os resultados.

## Rodar localmente

Pré-requisitos: Python 3.12+ e Node.js 20.9+.

```bash
# backend (http://localhost:8000, documentação em /docs)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload

# frontend (http://localhost:3000), em outro terminal
cd frontend
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

## Testes

```bash
cd backend && pytest -q
```

- `tests/test_engine.py`: valores dos slides 13–17 e dos apêndices B e C (hospitais).
- `tests/test_parity.py`: o motor Python reproduz o motor do protótipo em 60 problemas aleatórios. Para regenerar os casos: `node backend/tests/fixtures/gen_golden.js`.
- `tests/test_api.py`: rotas, erros, importação dos dois formatos de CSV e exportações.

O GitHub Actions (`.github/workflows/ci.yml`) roda os testes do backend e o build do frontend a cada push.

## Formato do CSV

Linhas que começam com `#` configuram o problema; as demais são alternativas. Separador vírgula, ponto e vírgula (com vírgula decimal, padrão do Excel em português) ou tabulação.

```csv
nome,Segurança do paciente,Disponibilidade de leitos,Qualidade da equipe
#tipo,beneficio,beneficio,beneficio
#peso,0.4,0.3,0.3
#min,0,0,0
#max,100,100,100
#classes,Alta qualidade,Média qualidade,Baixa qualidade
#limite:p1,70,70,70
#limite:p2,40,40,40
#central:p1,85,85,85
#central:p2,55,55,55
#central:p3,25,25,25
H1,85,80,90
H2,95,15,95
```

Sem `#min`/`#max`, o domínio sai dos dados. Sem perfis, eles são gerados igualmente espaçados no domínio.

## Deploy

O backend vai para o Render e o frontend para a Vercel, ambos no plano gratuito e com deploy automático a cada push no `main`. Faça nesta ordem, porque o frontend precisa da URL do backend.

**1. Backend no Render**

1. Entre em <https://dashboard.render.com> com a conta do GitHub e autorize o acesso a este repositório.
2. *New > Blueprint*, escolha este repositório e confirme. O `render.yaml` cria o serviço `multimoora-sort-api` (Python 3.13, raiz `backend`, health check em `/api/health`).
3. Quando o deploy terminar, abra `https://<servico>.onrender.com/api/health`. Deve responder `{"status":"ok", ...}`. Guarde essa URL.

**2. Frontend na Vercel**

1. Entre em <https://vercel.com/new> com a conta do GitHub e importe este repositório.
2. Em *Root Directory*, escolha `frontend`. O framework Next.js é detectado sozinho.
3. Em *Environment Variables*, crie `NEXT_PUBLIC_API_URL` com a URL do Render, sem barra no fim. Ela entra no build, então mudá-la exige um novo deploy.
4. *Deploy*.

**3. Conferir**

- O CORS do backend já aceita `https://multimoora-sort.vercel.app`, qualquer `https://multimoora-sort-*.vercel.app` (previews e nomes com sufixo) e `http://localhost:3000`. Se a Vercel der outro nome ao projeto, ajuste `CORS_ORIGINS` no painel do Render.
- Abra a aplicação, carregue um exemplo e exporte o PDF.
- Preencha as URLs na tabela do início deste README.

No plano gratuito o Render dorme após 15 minutos sem tráfego e leva cerca de um minuto para acordar. O frontend acorda o servidor assim que a página abre e, se a espera passar de 4 segundos, avisa o usuário.

## Decisões de método

1. Normalização mín–máx com domínio fixo; critério de custo invertido uma única vez (o artigo inverte duas vezes nas Eqs. 12, 13 e 15).
2. δ em escala comum para alternativas e perfis por padrão, como indica a Tabela 5 do artigo; a escala literal das Eqs. 26–27 é opcional.
3. A regra par a par é a extensão proposta pela equipe para corrigir a irreversibilidade (Propriedade 3).

## Referências

- Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). Computers & Industrial Engineering, 211, 111598. doi:10.1016/j.cie.2025.111598
- de Lima Silva, D. F.; de Almeida Filho, A. T. (2020). Sorting with TOPSIS through boundary and characteristic profiles. Computers & Industrial Engineering, 141, 106328.
- Brauers, W. K. M.; Zavadskas, E. K. (2010). Project management by MULTIMOORA as an instrument for transition economies. Technological and Economic Development of Economy, 16(1), 5–24.

O PDF embute a fonte DejaVu Sans (`backend/app/fonts`, licença em `LICENSE-DejaVu.txt`).
