# Tracking Obra

Controle familiar de reformas, feito com Vue 3, JavaScript, HTML/CSS, Firebase e Vercel.

# Site
https://tracking-obra.vercel.app/

## Rodar localmente

Requisitos: Node.js 22.12 ou superior da linha 22 e npm. O projeto foi verificado com Node 22.23.2.

### Interface com o Firebase configurado

No terminal, entre na pasta do projeto e instale as dependências:

```sh
cd /Users/pedrosegantini/Desktop/Pessoal/tracking-obra
npm ci
npm run dev
```

Abra o endereço exibido no terminal, normalmente http://127.0.0.1:5173. As alterações no código aparecem automaticamente; para encerrar, pressione `Ctrl+C`. Execute `npm ci` na primeira utilização ou após atualizar as dependências, não a cada inicialização.

Mantenha o `.env.local` já configurado. Em um novo checkout, crie esse arquivo a partir de `.env.example` somente se ele ainda não existir e preencha:

```dotenv
VITE_APP_MODE=firebase
VITE_FIREBASE_API_KEY=SUA_CHAVE_WEB
VITE_FIREBASE_AUTH_DOMAIN=SEU_PROJETO.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=SEU_PROJETO
VITE_FIREBASE_APP_ID=SEU_APP_ID
VITE_USE_EMULATORS=false
```

Autorize `localhost` e `127.0.0.1` em Firebase Authentication → Settings → Authorized domains. Entre com uma conta autorizada no aplicativo. Reinicie o servidor ao modificar variáveis de ambiente.

Esse modo usa o Firebase indicado no arquivo: os registros e alterações são reais nesse banco, mesmo com a interface rodando no computador. `npm run dev` executa somente a interface; criação/edição de usuários, concessão de acesso à Bateria e alteração de senha dependem da API descrita abaixo. Despesas, pagamentos da bateria e outras operações diretas no Firestore funcionam conforme suas permissões.

### Aplicativo completo, com API

Para testar também administração de contas, permissões da Bateria e alteração de senha, execute a interface e as funções locais com a Vercel CLI:

```sh
npx vercel@65.2.0 login
npx vercel@65.2.0 dev --listen 127.0.0.1:3000
```

Na primeira execução, vincule à equipe e ao projeto existente `tracking-obra`, sem criar um projeto novo. Abra http://127.0.0.1:3000 e use esse endereço para testar a interface e a API juntas. O comando `vercel dev` inicia o servidor local e não publica alterações.

Além das variáveis `VITE_`, disponibilize `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY` para o servidor local. Para configuração local, adicione essas três variáveis ao `.env.local`, usando o formato de `.env.admin.example` e os valores já configurados em `.env.admin`; preserve as aspas e os `\n` da chave privada. O `.env.admin` é usado pelos scripts com `--env-file` e não é carregado automaticamente pelo comando `vercel dev`. Credenciais administrativas nunca devem receber o prefixo `VITE_`.

Outra opção é configurar essas variáveis no ambiente **Development** do projeto na Vercel; `vercel dev` carrega as variáveis desse ambiente automaticamente. Variáveis cadastradas apenas em **Production** não substituem a configuração de desenvolvimento. Consulte a [documentação de variáveis de ambiente da Vercel](https://vercel.com/docs/environment-variables).

Para testar o aviso de troca de senha por e-mail, configure também as variáveis `SMTP_*` de `.env.admin.example`. Sem SMTP, a alteração de senha funciona, mas o aviso não é enviado.

### Prévia com dados fictícios

Para testar a interface sem autenticação e sem alterar o Firebase, mantenha seu `.env.local` e inicie com a substituição temporária de modo:

```sh
VITE_APP_MODE=demo npm run dev
```

Abra o endereço mostrado pelo Vite e clique em **Continuar**. Essa substituição vale somente para esse comando. A demonstração permite testar a administração sem executar a API.

Os dados ficam apenas no navegador. Para reiniciar a demonstração, remova as chaves `tracking-obra-demo-v1` e `tracking-obra-battery-v1` do `localStorage` nas ferramentas do navegador. O tema é salvo separadamente em `obra-theme`.

## Bateria

O controle é global e separado das reformas. Administradores têm acesso completo; os demais usuários começam sem acesso. Em Administração → Acesso à Bateria, configure Sem acesso, Visualizar ou Visualizar e editar. O campo `users/{uid}.batteryAccess` usa `none`, `view` ou `edit`; ausência do campo significa `none`.

Antes de publicar a interface, inicialize o preço de R$ 12.500,00 e publique as regras:

```sh
node --env-file=.env.admin scripts/bootstrap-battery.mjs
node --env-file=.env.admin scripts/deploy-rules.mjs --apply
```

A inicialização preserva o preço e os pagamentos existentes. Os dados ficam em `batteries/main` e na subcoleção `payments`; pagamentos são PIX e não entram nos totais das reformas. Depois publique o código atualizado na Vercel, incluindo a API administrativa e as regras de acesso.

## Segurança

A configuração Web do Firebase é pública por natureza e não concede acesso aos dados. Chaves administrativas, senha SMTP e tokens não devem aparecer em variáveis `VITE_`, no Git nem no conteúdo publicado. Veja a [orientação oficial sobre chaves Firebase](https://firebase.google.com/docs/projects/api-keys).

A autenticação usa persistência por sessão da aba. APIs verificam tokens, inclusive revogação, e as operações administrativas exigem administrador ativo no cadastro e no token. O Firestore valida os vínculos e as permissões independentemente da interface; ocultar botões não concede nem revoga acesso ao banco. A proteção contra descoberta de e-mails deve permanecer habilitada no Firebase Authentication.

O build de publicação exige `VITE_APP_MODE=firebase`, emuladores desativados e somente variáveis públicas reconhecidas. A demonstração fica restrita ao servidor local `npm run dev`. O build não gera source maps e bloqueia credenciais privadas identificadas no conteúdo gerado. A publicação aplica Content Security Policy e cabeçalhos de segurança; `.vercelignore` exclui arquivos locais de credenciais e backups.

Para conferir dependências e gerar o build, execute `npm audit` e `npm run build`. As atualizações de código e cabeçalhos só entram em vigor no site após novo deploy; alterações em `firestore.rules` exigem publicação separada das regras.

## Organização do projeto

```text
src/
  components/         Componentes reutilizáveis
  views/              Páginas da aplicação
  stores/             Estado e operações por responsabilidade
    auth.js           Sessão, login e segurança da conta
    renovations.js    Seleção, orçamento e sincronização de reformas
    expenses.js       Despesas e importação
    categories.js     Categorias
    administration.js Contas, vínculos e permissões
    battery.js        Preço e pagamentos da bateria
    demo.js           Dados fictícios locais
    state.js          Estado reativo compartilhado
    notifications.js  Mensagens da interface
    references.js     Referências do Firestore
    index.js          Exportações usadas pelas telas
  lib/                Integrações e utilitários exclusivos do navegador
shared/               Cálculos e validações usados pela interface e pelo servidor
api/                  Endpoints da Vercel
server/               Implementações exclusivas das APIs
scripts/              Inicialização, autorização e publicação de regras
  migrations/         Migrações do banco e seus auxiliares em lib/
tests/                Testes automatizados do projeto
public/               Arquivos estáticos públicos
```

As telas usam `src/stores/index.js`; os módulos internos importam suas dependências diretamente. As regras em `shared/` não dependem de Vue, Firebase ou credenciais. O código em `server/` permanece exclusivo do servidor.

Execute os scripts a partir da raiz do projeto. A migração atual fica em `scripts/migrations/migrate-schema.mjs`; sem `--apply`, o comando apenas simula as alterações:

```sh
node --env-file=.env.admin scripts/migrations/migrate-schema.mjs
```

Os scripts `migrate-schema-v2.mjs` e `migrate-memberships.mjs` também ficam em `scripts/migrations/`. Reorganizar os arquivos não executa migrações nem modifica dados no Firebase. Os comandos habituais `npm run dev`, `npm test` e `npm run build` continuam iguais.
