# MULTIMOORA-Sort · CIn-UFPE

Aplicação web que replica e estende o **MULTIMOORA-Sort**, método de classificação multicritério ordenada proposto em:

> Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). *MULTIMOORA-Sort: A multi-criteria sorting framework integrating criteria interactions, explanations, and preference disaggregation.* Computers & Industrial Engineering, 211, 111598. **[doi:10.1016/j.cie.2025.111598](https://doi.org/10.1016/j.cie.2025.111598)**

Trabalho da disciplina **CIN0192 Sistemas de Apoio à Decisão** (CIn-UFPE, Prof. Adiel Almeida Filho). Repositório da disciplina: <https://github.com/adielfilho/SAD>.

**Equipe:** Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena

| | |
| --- | --- |
| Aplicação | <https://multimoora-sort.vercel.app> |
| API e documentação interativa | <https://multimoora-sort-api.onrender.com/docs> |
| Vídeo demonstrativo | <https://www.youtube.com/watch?v=cj0zP-qk25U> |

A API roda no plano gratuito do Render, que dorme após 15 minutos sem uso. Por isso, o primeiro acesso pode levar cerca de um minuto, enquanto o servidor acorda.

## O que o sistema faz

- **Entrada de dados:** tabelas editáveis, colagem direta de planilhas (Excel/Google Sheets), importação de CSV e quatro problemas pré-carregados (*Hospitais Sort-B*, *Hospitais Sort-C*, *Fornecedores* e *Startups*).
- **Desagregação de preferências (PDA):** calibração de pesos e/ou perfis a partir de exemplos classificados na aba *Aprender (PDA)* dentro de *Dados*, respeitando a Suposição 5.
- **Classificação:** Sort-B (perfis-limite) e Sort-C (perfis centrais), com grau de dominância δ em escala comum ou literal.
- **Extensão par a par:** compara cada alternativa diretamente com cada perfil de referência, destacando divergências em relação à regra do artigo.
- **Explicação e auditoria:** régua de dominância δ, caixas por classe, ranking, duelo por lente, matriz de dominância (RS, RP, FMF e μ), cálculo passo a passo de $V = [X ; P]$ e contrafactual (critério único ou mudança conjunta).
- **Robustez:** teste de reversão de classificação (remoção de cada alternativa, inclusão de ideal e anti-ideal), sensibilidade ao deslocamento dos perfis ($\pm 10\%$) e sensibilidade aos pesos de cada critério.
- **Exportação e compartilhamento:** relatório completo em PDF (incluindo robustez), planilhas CSV (entrada e resultados), link compartilhável de cenário e temas claro, escuro e alto contraste com identidade visual do CIn-UFPE.

## Estrutura

```text
backend/     FastAPI: motor do método (app/engine.py), API, CSV, PDF e testes
frontend/    Next.js (App Router, TypeScript): interface, régua δ e cliente da API
exemplos/    CSVs de exemplo (hospitais dos slides e startups para aceleração)
prototipo/   motor JavaScript do protótipo validado, referência para os testes de paridade
```

Todo o cálculo ocorre no backend; o frontend coleta os dados, consulta a API e exibe os resultados.

## Rodar localmente

Pré-requisitos: Python 3.12+ e Node.js 20.9+.

```bash
# backend (http://127.0.0.1:8000, documentação em /docs)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload

# frontend (http://localhost:3000), em outro terminal
cd frontend
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
npm run dev
```

## Testes

```bash
# backend
cd backend && pytest -q

# frontend
cd frontend && npm run typecheck && npm run build
```

- `backend/tests/test_engine.py`: validação contra os slides 13–17, apêndices B e C (hospitais), contrafactual simples/conjunto, sensibilidade de pesos e PDA.
- `backend/tests/test_parity.py`: paridade do motor Python contra o protótipo JS em 60 problemas aleatórios (para regenerar: `node backend/tests/fixtures/gen_golden.js`).
- `backend/tests/test_api.py`: contratos da API, validação de entrada, importação/exportação CSV (incluindo sanitização), PDF e limites operacionais.

O GitHub Actions (`.github/workflows/ci.yml`) executa `pytest -q`, `npm run typecheck` e `npm run build` a cada push e pull request.

## Formato do CSV

Linhas iniciadas com `#` configuram o problema; as demais representam alternativas. Aceita separador vírgula, ponto e vírgula (padrão do Excel em português) ou tabulação.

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

Sem `#min`/`#max`, o domínio é inferido dos dados; sem perfis, eles são gerados igualmente espaçados no domínio.

## Deploy

O deploy é automático a cada push no `main`, e tudo roda nos planos gratuitos, sem cartão.

- **Backend no Render:** Blueprint definido em `render.yaml`. O serviço se chama `multimoora-sort-api` e o health check fica em `/api/health`. O CORS aceita `https://multimoora-sort.vercel.app`, as URLs de preview `multimoora-sort-*.vercel.app` e `http://localhost:3000`.
- **Frontend na Vercel:** o projeto usa *Root Directory* = `frontend` e a variável `NEXT_PUBLIC_API_URL=https://multimoora-sort-api.onrender.com`. Essa variável entra no build, então mudá-la exige um novo deploy.

## Decisões de método

1. **Normalização e custo:** mín–máx com domínio fixo e inversão única do critério de custo na normalização (o artigo original inverte duas vezes nas Eqs. 12, 13 e 15).
2. **Escala de δ:** escala comum para alternativas e perfis por padrão, conforme indicado pela Tabela 5 do artigo; a escala literal das Eqs. 26–27 é opcional.
3. **Regra par a par:** extensão proposta pela equipe para satisfazer a independência entre alternativas (Propriedade 3).
4. **PDA:** algoritmo evolutivo com garantia de monotonicidade dos perfis (Suposição 5).

## Referências

- **Artigo base:** Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). MULTIMOORA-Sort: A multi-criteria sorting framework integrating criteria interactions, explanations, and preference disaggregation. *Computers & Industrial Engineering*, 211, 111598. <https://doi.org/10.1016/j.cie.2025.111598>
- de Lima Silva, D. F.; de Almeida Filho, A. T. (2020). Sorting with TOPSIS through boundary and characteristic profiles. *Computers & Industrial Engineering*, 141, 106328.
- Brauers, W. K. M.; Zavadskas, E. K. (2006). The MOORA method and its application to privatization in a transition economy. *Control and Cybernetics*, 35(2), 445–469.
- Brauers, W. K. M.; Zavadskas, E. K. (2010). Project management by MULTIMOORA as an instrument for transition economies. *Technological and Economic Development of Economy*, 16(1), 5–24.
- Wachter, S.; Mittelstadt, B.; Russell, C. (2017). Counterfactual explanations without opening the black box. *Harvard Journal of Law & Technology*, 31, 841.

---

O PDF embute **Montserrat**, **Bitter** e **DejaVu Sans** (`backend/app/fonts`, licenças em `LICENSE-OFL.txt` e `LICENSE-DejaVu.txt`) e utiliza a marca gráfica oficial do **CIn-UFPE**.
