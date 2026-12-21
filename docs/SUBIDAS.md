# Subidas

| data | commit/PR | ambiente | quem aprovou | revisão | como desfazer |
|---|---|---|---|---|---|
| 2026-12-18 10:07 | `a2d7040` chore: scaffold — repositório público criado, primeiro envio | GitHub (main) | Victor 10:06 ("Sim, criar agora") | sem auditoria (só docs) | `gh repo edit victorsestrem/raio-x-curriculo --visibility private` |
| 2026-12-18 13:26 | `5f233bc` main reescrita (e-mail do autor trocado pelo noreply do GitHub; substitui `a2d7040` e `586aa55`) — push forçado | GitHub (main) | Victor 11:48 ("1 limpar"), Run dele 13:26 | sem auditoria (só autoria) | não se desfaz: o e-mail antigo não volta |
| 2026-12-18 13:27 | [PR #3](https://github.com/victorsestrem/raio-x-curriculo/pull/3) `7bba142` build(scaffold) — ramo enviado, PR aberto | GitHub (ramo) | Victor 11:44 ("Sim, push e PR") | Auditado: 7bba142 (PASS) | fechar o PR #3 |
| 2026-12-18 13:31 | [PR #3](https://github.com/victorsestrem/raio-x-curriculo/pull/3) merge `079443d` build(scaffold) — fase 1 | main → GitHub Pages | Victor 13:31 ("Merge agora") | Auditado: 7bba142 (PASS) | `git revert -m 1 079443d` (o Pages republica a versão anterior) |
| 2026-12-18 15:24 | [PR #4](https://github.com/victorsestrem/raio-x-curriculo/pull/4) push `252d445` style(ui) tela de entrada mais sutil | branch claude/entry-screen-polish-36973d → GitHub | Victor 14:58 ("pode seguir", depois da reconferência) | testes locais + laudo 5c3ad4e 24/24; sem auditoria (revisão rápida, só visual) | fechar o PR #4 sem merge |
| 2026-12-18 15:33 | [PR #4](https://github.com/victorsestrem/raio-x-curriculo/pull/4) merge `ab9005f` style(ui) tela de entrada mais sutil | main → GitHub Pages | Victor 15:33 ("Merge agora") | testes locais + laudo 5c3ad4e 24/24; sem auditoria (só visual) | `git revert -m 1 ab9005f` |
| 2026-12-18 18:00 | [PR #5](https://github.com/victorsestrem/raio-x-curriculo/pull/5) push `0bccc9c` feat(parsing) fase 2 | branch claude/phase-2-parsing-576d66 → GitHub | Victor 18:00 ("Push e PR") | testes locais 175/175, e2e 5/5, laudo 24/24; Auditado: 0bccc9c (PASS, depois de FAIL em 25a4619) | fechar o PR #5 sem merge |
| 2026-12-18 18:01 | [PR #5](https://github.com/victorsestrem/raio-x-curriculo/pull/5) merge `d1a0fff` feat(parsing) fase 2 | main → GitHub Pages | Victor ("Merge agora") | Auditado: 0bccc9c (PASS) | `git revert -m 1 d1a0fff` |
