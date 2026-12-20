/**
 * The terms the app recognizes in a job description, and which of them mean the same thing.
 *
 * Each line is one **group**: things a recruiter would accept for one another. Inside a group,
 * each argument is one **name**; `|` separates spellings of that same name.
 *
 *   group('tool', 'excel avançado', 'excel', 'planilhas|planilha eletrônica|spreadsheets')
 *
 * - The job asks for "Excel" and the resume says "Excel" or "excel": same name → **have**.
 * - The job asks for "Excel" and the resume says "planilhas": same group, other name →
 *   **have under another name** (partial credit, see docs/adr/0003-match-score.md).
 *
 * Spellings are compared after normalization (lowercase, no accents, singular, "power bi" =
 * "powerbi"), so write each one the natural way and do not repeat plural or accent variants.
 * A spelling may appear in one group only; a unit test checks it. How to add a group:
 * CONTRIBUTING.md, "Adding a term or a synonym".
 *
 * Words too ambiguous to recognize alone are left out on purpose: "R", "C" and "Go" (the
 * programming languages) would match ordinary words in any job description. Short words that are
 * only safe when written as a name start with `=`, and must then appear exactly like that, case
 * included: `=React` matches "React" but not "react quickly"; `=IA` matches "IA" but not "ele ia".
 */

export type TermCategory = 'skill' | 'tool' | 'certification' | 'language' | 'role' | 'other';

export interface TermGroup {
  /** Stable id: the first spelling of the first name, as written here. */
  readonly id: string;
  readonly category: TermCategory;
  /** Each name lists its spellings; names of one group are synonyms of each other. */
  readonly names: readonly (readonly string[])[];
}

function group(category: TermCategory, ...names: string[]): TermGroup {
  const spellings = names.map((name) => name.split('|').map((spelling) => spelling.trim()));
  return { id: (spellings[0]?.[0] ?? '').replace(/^=/u, ''), category, names: spellings };
}

export const TERM_GROUPS: readonly TermGroup[] = [
  // Data and business intelligence
  group('tool', 'power bi|powerbi|pbi'),
  group('tool', 'tableau'),
  group('tool', 'looker|looker studio|google data studio|data studio'),
  group('tool', 'qlik|qlik sense|qlikview'),
  group(
    'tool',
    'excel avançado|advanced excel',
    'excel|microsoft excel',
    'planilhas|planilha eletrônica|spreadsheets',
  ),
  group('tool', 'google sheets|planilhas google'),
  group('skill', 'sql|linguagem sql', 'consultas sql|sql queries'),
  group('tool', 'postgresql|postgres'),
  group('tool', 'mysql'),
  group('tool', 'sql server|microsoft sql server|mssql'),
  group('tool', 'oracle|oracle database', 'banco de dados oracle|banco oracle', 'pl/sql|plsql'),
  group('tool', 'mongodb|mongo'),
  group('skill', 'banco de dados|bancos de dados', 'databases|database'),
  group('tool', 'bigquery|google bigquery'),
  group('tool', 'snowflake'),
  group('tool', 'databricks'),
  group('tool', 'apache spark|spark|pyspark'),
  group('tool', 'airflow|apache airflow'),
  group('skill', 'etl|elt', 'pipelines de dados|pipeline de dados|data pipelines'),
  group('skill', 'data warehouse|dw', 'armazém de dados'),
  group(
    'skill',
    'dashboards|dashboard',
    'painéis|painel|painéis gerenciais|painel gerencial',
    'relatórios gerenciais|management reports',
  ),
  group('skill', 'kpis|kpi', 'indicadores|indicadores de desempenho', 'métricas|metrics'),
  group('skill', 'estatística|statistics'),
  group('skill', 'machine learning|aprendizado de máquina|=ML'),
  group('skill', 'inteligência artificial|=IA|=AI|artificial intelligence'),
  group('skill', 'análise de dados|data analysis', 'data analytics|analytics'),
  group('skill', 'visualização de dados|data visualization'),
  group('tool', 'pandas'),
  group('tool', 'sas'),

  // Software development
  group('tool', 'python'),
  group('tool', 'java'),
  group('tool', 'javascript|js', 'ecmascript'),
  group('tool', 'typescript|ts'),
  group('tool', 'node.js|nodejs|node'),
  group('tool', '=React|react.js|reactjs'),
  group('tool', 'react native'),
  group('tool', 'angular|angularjs'),
  group('tool', 'vue|vue.js|vuejs'),
  group('tool', 'next.js|nextjs'),
  group('tool', 'c#|csharp'),
  group('tool', '.net|dotnet|.net core|.net framework|asp.net'),
  group('tool', 'c++|cpp'),
  group('tool', 'golang'),
  group('tool', 'kotlin'),
  group('tool', '=Swift'),
  group('tool', 'php'),
  group('tool', 'laravel'),
  group('tool', 'ruby|ruby on rails|rails'),
  group('tool', 'spring boot|spring framework'),
  group('tool', 'django'),
  group('tool', 'flask'),
  group('tool', 'html|html5'),
  group('tool', 'css|css3'),
  group('tool', 'tailwind|tailwind css'),
  group('skill', 'api rest|apis rest|rest api|rest apis|restful', 'web services|webservices'),
  group('tool', 'graphql'),
  group('tool', 'git', 'controle de versão|version control'),
  group('tool', 'github'),
  group('tool', 'gitlab'),
  group('tool', 'docker', 'contêineres|containers'),
  group('tool', 'kubernetes|k8s'),
  group(
    'skill',
    'ci/cd|integração contínua|continuous integration',
    'entrega contínua|continuous delivery',
  ),
  group('tool', 'aws|amazon web services'),
  group('tool', 'azure|microsoft azure'),
  group('tool', 'gcp|google cloud|google cloud platform'),
  group('skill', 'computação em nuvem|cloud computing|cloud'),
  group('tool', 'linux'),
  group(
    'skill',
    'testes automatizados|automated testing|test automation',
    'testes unitários|unit tests|unit testing',
  ),
  group('skill', 'tdd|test-driven development'),
  group('skill', 'microsserviços|microservices'),
  group('skill', 'scrum', 'metodologias ágeis|metodologia ágil|agile|ágil'),
  group('skill', 'kanban'),
  group('tool', 'jira'),
  group('skill', 'devops'),

  // Sales and customer service
  group('tool', 'salesforce'),
  group('tool', 'hubspot'),
  group('tool', 'crm', 'gestão de relacionamento com o cliente|customer relationship management'),
  group('skill', 'vendas|sales', 'comercial'),
  group('skill', 'vendas b2b|b2b sales|b2b'),
  group('skill', 'prospecção|prospecting|lead generation', 'geração de leads'),
  group('skill', 'negociação|negotiation'),
  group('skill', 'pós-venda|after-sales', 'sucesso do cliente|customer success'),
  group(
    'skill',
    'atendimento ao cliente|customer service',
    'atendimento|customer support|suporte ao cliente',
  ),
  group('skill', 'metas de vendas|sales targets|sales quotas', 'cotas de vendas'),
  group('skill', 'funil de vendas|sales funnel|pipeline de vendas|sales pipeline'),

  // Administrative, finance and operations
  group('tool', 'sap|sap erp'),
  group('tool', 'totvs|protheus'),
  group('tool', 'erp', 'sistema de gestão integrada'),
  group('skill', 'contas a pagar|accounts payable'),
  group('skill', 'contas a receber|accounts receivable'),
  group('skill', 'conciliação bancária|bank reconciliation'),
  group('skill', 'fluxo de caixa|cash flow'),
  group('skill', 'faturamento|billing|invoicing'),
  group('skill', 'orçamento|budgeting', 'planejamento orçamentário|financial planning'),
  group('skill', 'contabilidade|accounting'),
  group('skill', 'departamento pessoal|folha de pagamento|payroll'),
  group('skill', 'recrutamento e seleção|recruiting|recruitment|talent acquisition'),
  group('skill', 'gestão de projetos|gerenciamento de projetos|project management'),
  group('skill', 'gestão de estoque|controle de estoque|inventory management|inventory control'),
  group('skill', 'logística|logistics', 'supply chain|cadeia de suprimentos'),
  group('skill', 'compras|procurement|purchasing', 'suprimentos'),
  group('tool', 'pacote office|microsoft office|ms office|office 365|microsoft 365'),
  group('tool', 'microsoft word|ms word'),
  group('tool', 'powerpoint|microsoft powerpoint'),
  group('skill', 'lean manufacturing', 'melhoria contínua|continuous improvement|kaizen'),
  group('skill', 'six sigma|lean six sigma'),

  // Marketing
  group('skill', 'marketing digital|digital marketing'),
  group('skill', 'seo|search engine optimization', 'otimização para buscadores'),
  group('skill', 'links patrocinados|paid search|search engine marketing'),
  group('tool', 'google ads|google adwords|adwords'),
  group('tool', 'meta ads|facebook ads|instagram ads'),
  group('tool', 'google analytics|ga4'),
  group('tool', 'google tag manager|gtm'),
  group('skill', 'mídias sociais|redes sociais|social media'),
  group(
    'skill',
    'marketing de conteúdo|content marketing',
    'produção de conteúdo|content creation|copywriting',
  ),
  group('skill', 'e-mail marketing|email marketing'),
  group('skill', 'inbound marketing'),
  group('skill', 'branding|gestão de marca|brand management'),
  group('skill', 'growth marketing|growth hacking'),
  group('tool', 'rd station'),
  group('tool', 'figma'),
  group('tool', 'photoshop|adobe photoshop'),
  group('tool', 'illustrator|adobe illustrator'),
  group(
    'skill',
    'ux|experiência do usuário|user experience',
    'ui|interface do usuário|user interface',
  ),

  // Certifications
  group('certification', 'pmp|project management professional'),
  group('certification', 'itil'),
  group('certification', 'cpa-10'),
  group('certification', 'cpa-20'),
  group('certification', 'cea'),
  group('certification', 'aws certified|certificação aws'),
  group('certification', 'scrum master|csm|psm'),
  group('certification', 'cfa'),

  // Languages
  group('language', 'inglês|english'),
  group('language', 'espanhol|spanish'),
  group('language', 'português|portuguese'),
  group('language', 'francês|french'),
  group('language', 'alemão|german'),

  // Job titles
  group(
    'role',
    'analista de dados|data analyst',
    'analista de bi|bi analyst|analista de business intelligence',
  ),
  group('role', 'cientista de dados|data scientist'),
  group('role', 'engenheiro de dados|engenheira de dados|data engineer'),
  group(
    'role',
    'desenvolvedor|desenvolvedora|developer',
    'programador|programadora|programmer',
    'engenheiro de software|engenheira de software|software engineer',
  ),
  group(
    'role',
    'desenvolvedor front-end|desenvolvedora front-end|front-end developer|frontend developer',
  ),
  group(
    'role',
    'desenvolvedor back-end|desenvolvedora back-end|back-end developer|backend developer',
  ),
  group(
    'role',
    'desenvolvedor full stack|desenvolvedora full stack|full stack developer|fullstack developer',
  ),
  group('role', 'analista de marketing|marketing analyst'),
  group(
    'role',
    'vendedor|vendedora|representante comercial|sales representative',
    'executivo de vendas|executiva de vendas|account executive',
  ),
  group(
    'role',
    'assistente administrativo|assistente administrativa|administrative assistant',
    'auxiliar administrativo|auxiliar administrativa',
  ),
  group('role', 'analista financeiro|analista financeira|financial analyst'),
  group('role', 'gerente de projetos|project manager'),
  group('role', 'product manager|gerente de produto', 'product owner|=PO'),
];
