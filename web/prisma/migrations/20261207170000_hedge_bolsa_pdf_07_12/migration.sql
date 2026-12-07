-- BOLSA NY: atualiza conforme a impressao da aba BOLSA NY da planilha (bolsa nayme.pdf, 01/09 a 07/12/2026).
-- 255 de 267 linhas ja estavam iguais. Diferencas:
--   * 7 lancamentos com lotes positivos estavam como VENDA: na planilha sao COMPRA.
--   * Venda STONEX -0,48 lote a 264,95: data 01/12/2026 (estava 02/12/2026).
--   * 4 lancamentos novos de 07/12/2026.
UPDATE "hedge_registros" SET "dados" = jsonb_set("dados", '{status}', '"COMPRA"'), "updatedAt" = CURRENT_TIMESTAMP
WHERE "aba" = 'bolsa-ny-nayme' AND "dados"->>'status' = 'VENDA' AND "dados"->>'kc' = 'KCH7' AND ("dados"->>'lotes')::numeric > 0
  AND "ordem" IN (3451, 3452, 3455, 3457, 3464, 3465, 3466);
UPDATE "hedge_registros" SET "dados" = jsonb_set("dados", '{data}', '"2026-12-01"'), "updatedAt" = CURRENT_TIMESTAMP
WHERE "aba" = 'bolsa-ny-nayme' AND "ordem" = 3454 AND "dados"->>'data' = '2026-12-02' AND "dados"->>'corretora' = 'STONEX';
INSERT INTO "hedge_registros" ("id", "aba", "ordem", "dados", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'bolsa-ny-nayme', (SELECT MAX("ordem") FROM "hedge_registros" WHERE "aba" = 'bolsa-ny-nayme') + v.n, v.dados::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
  (1, '{"kc": "KCH7", "data": "2026-12-07", "lotes": -1.63, "nivel": 269, "opcao": "03/2027", "status": "VENDA", "posicao": "SHORT", "corretora": "HEDGEPOINT"}'),
  (2, '{"kc": "KCH7", "data": "2026-12-07", "lotes": 1.63, "nivel": 268, "opcao": "03/2027", "status": "COMPRA", "posicao": "SHORT", "corretora": "HEDGEPOINT"}'),
  (3, '{"kc": "KCH7", "data": "2026-12-07", "lotes": -1.63, "nivel": 269, "opcao": "03/2027", "status": "VENDA", "posicao": "SHORT", "corretora": "HEDGEPOINT"}'),
  (4, '{"kc": "KCH7", "data": "2026-12-07", "lotes": 0.84, "nivel": 267.9, "opcao": "03/2027", "status": "COMPRA", "posicao": "SHORT", "corretora": "HEDGEPOINT"}')
) v(n, dados);
