# GranaCerta: app de celular (jogo)

Versão para Android do GranaCerta, ligada direto ao **Supabase** (projeto `Granacerta`, ref `wckwbkjpsvfylpnximgc`).
Usa as mesmas tabelas que o site Spring Boot cria (`usuarios`, `licoes`, `perguntas`, `tentativas`, `categorias`, `transacoes`, `metas`).
O que o jogador faz no app aparece no banco e no site, e o contrário também.

## O que tem

| Aba | O que faz | Grava no banco |
|---|---|---|
| Trilha | Lições viram fases; cada fase libera a próxima com 60% ou mais; 1 a 3 estrelas | `tentativas` |
| Quiz | Uma pergunta por vez, resposta na hora com explicação, combo de acertos | `tentativas` (10 pts por acerto + 20 se gabaritar, igual ao site) |
| Grana | Saldo do mês, score de saúde financeira, regra 50-30-20, lançar e apagar movimentações | `transacoes` |
| Metas | Progresso, valor por mês sugerido, depositar, criar e apagar | `metas`, `transacoes` |
| Ranking | Pódio e lista por pontos | (só lê) |
| Mais | Simuladores (juros compostos, rotativo, à vista x parcelado), editar/trocar jogador | `usuarios` |

Lições, perguntas e categorias o app só lê (o cadastro continua pelo site).

## Liberar o banco (uma vez só)

Rode `supabase/acesso-app.sql` no SQL Editor do Supabase. Ele liga o RLS e dá à chave pública do app:
leitura em todas as tabelas e escrita só em `usuarios`, `transacoes`, `metas` e `tentativas`.
O site não é afetado (ele conecta como `postgres`).

## Gerar o APK

Precisa de Node, JDK 21 e Android SDK (`android/local.properties` aponta para o SDK).

```bash
npm install
npm run build
npx cap sync android
cd android && gradlew.bat assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk (copie para apk/GranaCerta.apk)
```

Testar no navegador: `npm run dev`.
