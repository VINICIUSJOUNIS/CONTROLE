-- BOLSA NY: 3 vendas KCH5 (opcao 03/2025) digitadas na planilha com data 03/02/2028.
-- Estao entre 31/01/2025 e 04/02/2025 (linhas 1718-1720 do Excel) e o contrato vence em
-- 03/2025: a data correta e 03/02/2025 (confirmado pelo usuario). Com 2028 apareciam no topo.
UPDATE "hedge_registros"
SET "dados" = jsonb_set("dados", '{data}', '"2025-02-03"'), "updatedAt" = CURRENT_TIMESTAMP
WHERE "aba" = 'bolsa-ny-nayme' AND "dados"->>'data' = '2028-02-03' AND "dados"->>'kc' = 'KCH5' AND "ordem" IN (1718, 1719, 1720);
