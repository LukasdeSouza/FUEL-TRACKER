# AutoFuel — Sistema de Rastreamento de Consumo de Combustível (POC)

Aplicação web moderna, responsiva e de alta precisão para monitoramento de consumo real de combustível veicular, histórico de abastecimentos, telemetria de viagens e análise comparativa de postos de combustível.

Desenvolvida com foco em **confiabilidade matemática**, seguindo a metodologia rigorosa **tanque-cheio a tanque-cheio** e padrões de engenharia de software de ponta.

---

## 🛠️ Tecnologias Utilizadas

- **Frontend & UI:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Canvas Confetti
- **Roteamento:** React Router DOM (v6)
- **Visualização de Dados & Gráficos:** Recharts (séries temporais, comparativos e barras)
- **Mapas & Geolocalização:** Leaflet, OpenStreetMap, Browser Geolocation API
- **Backend & Banco de Dados:** Supabase (Autenticação JWT, PostgreSQL com Row Level Security - RLS)
- **Localização:** Português (Brasil) - `pt-BR`, Real Brasileiro (`R$`), quilômetros (`km`), litros (`L`) e consumo em `km/L`

---

## 📐 Metodologia de Cálculo de Consumo (Tanque Cheio a Tanque Cheio)

Diferente de aplicativos comuns que calculam estimativas imprecisas em abastecimentos avulsos, o **AutoFuel** implementa um motor de cálculo com rigor metrológico:

1. **Início de Ciclo:** Um abastecimento completo (tanque cheio) inicia um ciclo de medição.
2. **Abastecimentos Parciais:** Se o usuário colocar 10L ou 20L sem encher o tanque, esses litros e valores são acumulados na contabilidade do ciclo ativo sem gerar falsos cálculos parciais.
3. **Fechamento do Ciclo:** O próximo abastecimento com **tanque cheio** fecha o ciclo.
4. **Fórmula:**
   $$\text{Consumo (km/L)} = \frac{\text{Hodômetro Final} - \text{Hodômetro Inicial}}{\sum \text{Litros Parciais} + \text{Litros do Fechamento}}$$
5. **Nível de Confiança:**
   - **Alta Confiança:** Ciclo completo, hodômetros consistentes e mesmo combustível.
   - **Média Confiança:** Ciclos com abastecimentos parciais intermediários.
   - **Baixa Confiança / Misto:** Troca de combustível durante o ciclo (ex: gasolina + etanol), ciclo com menos de 30 km ou discrepâncias de hodômetro.
6. **Detecção de Anomalias:** O sistema sinaliza divergências acentuadas contra a referência oficial do veículo (Inmetro) ou inconsistências de hodômetro.

---

## ⛽ Análise de Postos & Regra de Negócio Ética

Conforme especificado nos requisitos de produto:
- O sistema calcula o rendimento médio, custo por km e preço médio praticado por posto.
- **Regra Ética Fundamental:** Um rendimento inferior **nunca** é classificado como combustível adulterado. O sistema apresenta alertas informativos destacando a influência de fatores externos como trânsito, ar-condicionado, relevo, calibragem e estilo de direção.

---

## 🗄️ Estrutura do Banco de Dados Supabase (PostgreSQL)

O arquivo de migração completo está disponível em [`supabase/schema.sql`](supabase/schema.sql) e [`supabase/migrations/20261130000000_fuel_tracker_schema.sql`](supabase/migrations/20261130000000_fuel_tracker_schema.sql):

- `profiles`: Perfis de usuário com preferências de unidade e moeda.
- `vehicles`: Veículos com especificações técnicas e referências oficiais de consumo (Inmetro - Cidade e Estrada para Gasolina e Etanol).
- `fuel_stations`: Postos de gasolina cadastrados com coordenadas geográficas.
- `refuelings`: Registros de abastecimento (tanque cheio e parcial, litros, valor total, preço/L calculado e hodômetro).
- `trips`: Deslocamentos manuais e gravações de percursos.
- `gps_points`: Pontos geográficos com latitude, longitude, altitude, velocidade e precisão (filtragem de drift).
- `consumption_cycles`: Ciclos tanque a tanque calculados com nível de confiança e métricas financeiras.
- **Row Level Security (RLS):** Todas as tabelas possuem políticas RLS ativas para garantir o isolamento estrito entre usuários (`auth.uid() = user_id`).

---

## 🚀 Como Executar o Projeto

### 1. Clonar e Instalar Dependências

```bash
cd FUEL-TRACKER
npm install
```

### 2. Configurar Variáveis de Ambiente

Copie o `.env.example` para `.env`:

```env
VITE_SUPABASE_URL=https://cicdgeswdewaugcgwyyo.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_NYbR-otHkm6XOFSFNtXwOg_0CDIVKWU
```

### 3. Executar o Script SQL no Supabase

1. Acesse o [Painel do Supabase](https://supabase.com/dashboard/project/cicdgeswdewaugcgwyyo/sql).
2. Abra o **SQL Editor**.
3. Copie o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
*(Nota: O aplicativo possui uma camada de resiliência inteligente que permite testar todas as funcionalidades imediatamente mesmo se o banco ainda não tiver executado a migração).*

### 4. Iniciar o Servidor de Desenvolvimento

```bash
npm run dev
```

Acesse em seu navegador: `http://localhost:5173`.

---

## ✨ Funcionalidades Entregues

1. **Dashboard Automotivo:**
   - Métricas em tempo real (Consumo médio km/L, Custo por km, Total gasto, Total litros, Último abastecimento).
   - Comparativo com a referência oficial do veículo (Inmetro).
   - 4 Gráficos interativos (Consumo ao longo do tempo, Custo/km, Gasolina vs. Etanol, Despesas mensais).
   - Central de Alertas e Anomalias de consumo detectadas.
   - Tabela de ciclos tanque a tanque com badges de nível de confiança.

2. **Garagem de Veículos:**
   - Cadastro completo de múltiplos veículos com especificações e consumo de referência.
   - Alternador rápido de veículo ativo no cabeçalho.
   - Histórico isolado por veículo.

3. **Gestão de Abastecimentos:**
   - Formulário com cálculo automático e instantâneo de preço por litro.
   - Suporte nativo a abastecimentos parciais e tanque cheio.
   - Botão para captura da localização GPS do posto via Geolocation API.
   - Cadastro de novos postos inline direto no modal de abastecimento.

4. **Postos & Comparativo de Desempenho:**
   - Mapa interativo (Leaflet / OpenStreetMap) com marcadores dos postos.
   - Cards de desempenho com percentual de variação em relação à média do veículo.
   - Mensagens orientativas baseadas na regra de negócio ética.

5. **Viagens & Rastreamento GPS:**
   - **Método 1 (Manual):** Cálculo automático de distância entre hodômetros com validação contra inconsistências.
   - **Método 2 (GPS ao Vivo):** HUD em tempo real com distância percorrida, tempo, velocidade instantânea, precisão do sinal em metros e traçado da rota no mapa.
   - Filtro de ruído e deriva estacionária (descarta pontos com precisão > 35m e movimentação < 5m).
   - Aviso obrigatório sobre suspensão de segundo plano no navegador e tela de correção manual ao finalizar.

6. **Análises & Paridade de Combustível:**
   - Filtros cruzados por veículo, combustível, posto e período.
   - Simulador de Paridade Real (calcula a relação técnica exata do motor entre Etanol e Gasolina, superando a regra genérica dos 70%).
