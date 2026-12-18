# Subidas

| data | commit/PR | ambiente | quem aprovou | revisão | como desfazer |
|---|---|---|---|---|---|
| 2026-12-18 10:07 | `a2d7040` chore: scaffold — repositório público criado, primeiro envio | GitHub (main) | Victor 10:06 ("Sim, criar agora") | sem auditoria (só docs) | `gh repo edit victorsestrem/raio-x-curriculo --visibility private` |
| 2026-12-18 13:26 | `5f233bc` main reescrita (e-mail do autor trocado pelo noreply do GitHub; substitui `a2d7040` e `586aa55`) — push forçado | GitHub (main) | Victor 11:48 ("1 limpar"), Run dele 13:26 | sem auditoria (só autoria) | não se desfaz: o e-mail antigo não volta |
| 2026-12-18 13:27 | [PR #3](https://github.com/victorsestrem/raio-x-curriculo/pull/3) `7bba142` build(scaffold) — ramo enviado, PR aberto | GitHub (ramo) | Victor 11:44 ("Sim, push e PR") | Auditado: 7bba142 (PASS) | fechar o PR #3 |
| 2026-12-18 13:31 | [PR #3](https://github.com/victorsestrem/raio-x-curriculo/pull/3) merge `079443d` build(scaffold) — fase 1 | main → GitHub Pages | Victor 13:31 ("Merge agora") | Auditado: 7bba142 (PASS) | `git revert -m 1 079443d` (o Pages republica a versão anterior) |
