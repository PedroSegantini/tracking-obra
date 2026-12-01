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
