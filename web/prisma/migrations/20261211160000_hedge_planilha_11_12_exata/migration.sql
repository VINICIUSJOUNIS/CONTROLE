-- Pedido do usuario em 11/12/2026: "coloca igual a planilha" - desfaz as excecoes da carga
-- 20261211150000 e deixa os lancamentos exatamente como na PLANILHA_HEDGE_NAYME 11-12-2026:
-- bolsa KCH5 com data 03/02/2028, vencimentos das NDFs como na planilha, cafes de 2023 com
-- FIXADAS da planilha, campos vazios na planilha ficam vazios (observacoes, datas, historico de
-- fixacoes), status como na planilha. O estoque ja esta igual a planilha (carga anterior).
-- ENDIVIDAMENTO: o modulo de ACC prevalece (fonte da verdade); a planilha nao e usada.

--   trava-ndf-us-nayme: 4 alterados, 0 incluidos, 0 excluidos, 367 iguais
--   bolsa-ny-nayme: 0 alterados, 3 incluidos, 3 excluidos, 3484 iguais
--   venda-mi: 3 alterados, 0 incluidos, 0 excluidos, 973 iguais
--   vendas-merc-externo-nayme: 0 alterados, 0 incluidos, 0 excluidos, 261 iguais
--   compras-em-reais-nayme: 4 alterados, 0 incluidos, 0 excluidos, 3769 iguais
--   cafes-a-fixar-nayme: 7 alterados, 0 incluidos, 0 excluidos, 908 iguais
--   compras-futuras: 0 alterados, 0 incluidos, 0 excluidos, 24 iguais
--   vendas-futuras: 0 alterados, 0 incluidos, 0 excluidos, 8 iguais

-- trava-ndf-us-nayme
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","tipo":"COMPRA","valorUsd":340000,"liquidacao":0,"nivelUsd":5.713,"nivelVenda":0,"corretora":"BS2","contrato":"NDF","status":"A LIQUIDAR","vencimento":"2026-01-04","ajusteInformado":null}'::jsonb, "ordem" = 369, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '90bb5ec6-f3fb-44bc-8541-d6543e2d5e82';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","tipo":"COMPRA","valorUsd":350000,"liquidacao":0,"nivelUsd":5.67,"nivelVenda":0,"corretora":"BS2","contrato":"NDF","status":"A LIQUIDAR","vencimento":"2026-01-04","ajusteInformado":null}'::jsonb, "ordem" = 370, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '20a09e7f-1584-4106-b2fe-843b5fcc2b62';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-08","tipo":"VENDA","valorUsd":-200000,"liquidacao":0,"nivelUsd":5.76,"nivelVenda":0,"corretora":"BS2","contrato":"NDF","status":"A LIQUIDAR","vencimento":"2027-01-04","ajusteInformado":null}'::jsonb, "ordem" = 371, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '62820ecf-4fc9-46ab-a8cb-3884360f31f8';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-09","tipo":"COMPRA","valorUsd":265000,"liquidacao":0,"nivelUsd":5.725,"nivelVenda":0,"corretora":"BS2","contrato":"NDF","status":"A LIQUIDAR","vencimento":"2026-01-08"}'::jsonb, "ordem" = 372, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '000dc718-8e69-4a50-acf3-1086ac73903a';

-- bolsa-ny-nayme
DELETE FROM "hedge_registros" WHERE "id" = '2d73bab6-e4fe-489f-b283-67ee4f7966d0' AND "aba" = 'bolsa-ny-nayme';
DELETE FROM "hedge_registros" WHERE "id" = 'edf9edc1-c2d7-496d-acf1-ae15b57c573b' AND "aba" = 'bolsa-ny-nayme';
DELETE FROM "hedge_registros" WHERE "id" = 'ea962a7f-7de0-4e35-ac8c-4ad90ab74f4d' AND "aba" = 'bolsa-ny-nayme';
INSERT INTO "hedge_registros" ("id", "aba", "ordem", "dados", "createdAt", "updatedAt") VALUES
(gen_random_uuid()::text, 'bolsa-ny-nayme', 1718, '{"data":"2028-02-03","lotes":-0.38,"nivel":386.5,"corretora":"HEDGEPOINT","kc":"KCH5","status":"VENDA","opcao":"03/2025","posicao":"SHORT"}'::jsonb, TIMESTAMP '2026-12-11 13:26:00' - INTERVAL '1 second', CURRENT_TIMESTAMP),
(gen_random_uuid()::text, 'bolsa-ny-nayme', 1719, '{"data":"2028-02-03","lotes":-1,"nivel":380.5,"corretora":"HEDGEPOINT","kc":"KCH5","status":"VENDA","opcao":"03/2025","posicao":"SHORT"}'::jsonb, TIMESTAMP '2026-12-11 13:26:00' - INTERVAL '1 second', CURRENT_TIMESTAMP),
(gen_random_uuid()::text, 'bolsa-ny-nayme', 1720, '{"data":"2028-02-03","lotes":-1.76,"nivel":382.35,"corretora":"HEDGEPOINT","kc":"KCH5","status":"VENDA","opcao":"03/2025","posicao":"SHORT"}'::jsonb, TIMESTAMP '2026-12-11 13:26:00' - INTERVAL '1 second', CURRENT_TIMESTAMP);

-- venda-mi
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-11-25","sacas":550,"cliente":"COOXUPE (NAYME) (1100)","ordemVenda":"OV:392.1","valorUnit":1620,"ny":270,"dolar":5.8193,"padrao":"RA11B - 30% CATA","mesEntrega":"2026-07-15"}'::jsonb, "ordem" = 958, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '64df9462-4e00-4cf3-ac9b-115876e7d17e';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","sacas":300,"cliente":"VOLCAFÉ","ordemVenda":"OV:408.1","valorUnit":1820,"ny":269.4,"dolar":5.6838,"padrao":"CD 13% CATA - CONF. AMOSTRA","mesEntrega":"2026-07-15"}'::jsonb, "ordem" = 973, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '17260013-427b-433c-b852-20570de1f5ea';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","sacas":550,"cliente":"COOXUPE (NAYME)","ordemVenda":"OV:410.1","valorUnit":1810,"ny":268.76,"dolar":5.6838,"padrao":"CD 13% CATA","mesEntrega":"2026-07-15","status":"EMBARCADO"}'::jsonb, "ordem" = 974, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'c706e150-bde1-48b4-8c12-4c6d010f867f';

-- vendas-merc-externo-nayme

-- compras-em-reais-nayme
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","sacas":300,"produtor":"MOYSES DE GOUVEIA HERINGER (CARDOSO COFFEES)","ordemCompra":"OC:1662.1","valorSaca":1750,"ny":269.4,"dolar":5.6838,"padrao":"CD 13% CATA - 58% #17","embalagem":"GRANEL","status":"ENTREGUE"}'::jsonb, "ordem" = 3763, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '511b263b-8074-46b5-9e9d-1e1f6e05dc24';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","sacas":300,"produtor":"RUY HERINGER (CARDOSO COFFEES)","ordemCompra":"OC:1664.1","valorSaca":1750,"ny":269.4,"dolar":5.6838,"padrao":"CD 13% CATA - 58% #17","embalagem":"GRANEL","status":"COMPRADO"}'::jsonb, "ordem" = 3764, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '26bf6451-c7be-414e-8b59-834df3d3983e';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","sacas":15,"produtor":"IVANETE ALVES DE ALMEIDA CAVOLI","ordemCompra":"OC:1663.1","valorSaca":1400,"ny":269.4,"dolar":5.6838,"padrao":"DURO 35% CATA - 50% #17","embalagem":"GRANEL","status":"COMPRADO"}'::jsonb, "ordem" = 3765, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '4e6043e8-4cf3-4819-a0d0-d97423ad5edd';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-07","sacas":300,"produtor":"RUY HERINGER (CARDOSO COFFEES)","ordemCompra":"OC:1668.1","valorSaca":1750,"ny":269.4,"dolar":5.6838,"padrao":"CD 13% CATA - 58% #17","embalagem":"GRANEL","status":"COMPRADO"}'::jsonb, "ordem" = 3766, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '387e6482-f50a-4669-9b1d-e21ad7c08f07';

-- cafes-a-fixar-nayme
UPDATE "hedge_registros" SET "dados" = '{"data":"2023-04-12","qtdAFixar":-0.37,"fixadas":-0.37,"produtor":"PAULO FIRMINO/SIDNEY","valorSaca":0,"padrao":"NATURAL 2º","peneira":"BC","ordemCompra":"OC-1459/24","status":"A FIXAR"}'::jsonb, "ordem" = 31, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '8d8125bf-c15b-4800-a709-370359c42c1d';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-06-17","qtdAFixar":-138,"fixadas":56,"produtor":"ANTONIO ALVES COSTA LIGNANI","valorSaca":0,"padrao":"DURO 23% CATA - 25% #17","peneira":"BC","ordemCompra":"OC:711.1","status":"A FIXAR"}'::jsonb, "ordem" = 669, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '07aa976f-cdbe-4560-b51b-af4eb79b6373';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-07-30","qtdAFixar":-35.66,"fixadas":35.66,"produtor":"DOUGLAS GOMES ARAÚJO (MARCOS TOP)","valorSaca":1550,"padrao":"DURO 17% CATA - 25% #17","peneira":"BC","ordemCompra":"OC:995.1","ny":266.3,"dolar":5.74,"dataFixacao":"2026-12-08","status":"A FIXAR"}'::jsonb, "ordem" = 751, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'be5b3126-1ca9-4e49-8d2f-d165e31f694c';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-09-10","qtdAFixar":-661.5,"fixadas":661.5,"produtor":"MARCELO CAFÉ (HYARNE E FILHOS)","valorSaca":1780,"padrao":"CD 6% CATA - 55% #17","peneira":"BC","ordemCompra":"OC:1300.1","ny":269,"dolar":5.6583,"dataFixacao":"2026-12-07","status":"A FIXAR"}'::jsonb, "ordem" = 837, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '81a91ac4-644b-4601-b22e-7055e370faad';
UPDATE "hedge_registros" SET "dados" = '{"data":"2023-03-09","qtdAFixar":-7.05,"fixadas":1,"produtor":"JOSE GONÇALVES DA CUNHA","valorSaca":0,"padrao":"PALHINHA","peneira":"BC","status":"A FIXAR"}'::jsonb, "ordem" = 18, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'aa48f5ac-1f9d-4d05-ad49-c836935bc61c';
UPDATE "hedge_registros" SET "dados" = '{"data":"2023-03-09","qtdAFixar":-8.7,"fixadas":2,"produtor":"JOSE GONÇALVES DA CUNHA","valorSaca":0,"padrao":"ESCOLHA","peneira":"BC","status":"A FIXAR"}'::jsonb, "ordem" = 19, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '034ccdc1-450e-4063-9df5-7ca8912fce95';
UPDATE "hedge_registros" SET "dados" = '{"data":"2023-03-24","qtdAFixar":-4.62,"fixadas":0,"produtor":"EDVALDO LOPES FERNANDES","valorSaca":0,"padrao":"CATA DURO","peneira":"BC","status":"A FIXAR"}'::jsonb, "ordem" = 23, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = '4d0b101f-e428-455d-ade5-d3cd7b8637e1';

-- compras-futuras

-- vendas-futuras

-- Nova base do estoque: tira a base antiga dos lancamentos e zera os movimentos automaticos.
UPDATE "hedge_registros" SET "dados" = "dados" - 'baseEstoque' WHERE "aba" IN ('compras-em-reais-nayme', 'venda-mi', 'vendas-merc-externo-nayme', 'cafes-a-fixar-nayme') AND "dados" ? 'baseEstoque';
-- ESTOQUE CAFE NAYME: saldos por tipo da planilha 11-12 (saldo 25.672,021 sacas, igual ao DASHBOARD da planilha).
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-11","tipo":"ESTOQUE NAYME","sacas":397000,"observacao":"Saldo importado da planilha 11-12-2026 (linha 3)"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "aba" = 'estoque-cafe-nayme' AND "dados"->>'tipo' = 'ESTOQUE NAYME';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-11","tipo":"ESTOQUE A FIXAR","sacas":2762.89,"observacao":"Saldo importado da planilha 11-12-2026 (linha 4)"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "aba" = 'estoque-cafe-nayme' AND "dados"->>'tipo' = 'ESTOQUE A FIXAR';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-11","tipo":"ENTREGAS NAYME","sacas":194681.75,"observacao":"Saldo importado da planilha 11-12-2026 (linha 5)"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "aba" = 'estoque-cafe-nayme' AND "dados"->>'tipo' = 'ENTREGAS NAYME';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-11","tipo":"ENTREGAS A FIXAR","sacas":99439.211,"observacao":"Saldo importado da planilha 11-12-2026 (linha 6)"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "aba" = 'estoque-cafe-nayme' AND "dados"->>'tipo' = 'ENTREGAS A FIXAR';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-11","tipo":"VENDAS INTERNA","sacas":543468,"observacao":"Saldo importado da planilha 11-12-2026 (linha 7)"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "aba" = 'estoque-cafe-nayme' AND "dados"->>'tipo' = 'VENDAS INTERNA';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-11","tipo":"VENDAS EXTERNAS","sacas":119237,"observacao":"Saldo importado da planilha 11-12-2026 (linha 8)"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "aba" = 'estoque-cafe-nayme' AND "dados"->>'tipo' = 'VENDAS EXTERNAS';
UPDATE "hedge_registros" SET "dados" = '{"data":"2026-12-11","tipo":"DEVOLUCAO","sacas":5506.83,"observacao":"Saldo importado da planilha 11-12-2026 (linha 9)"}'::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "aba" = 'estoque-cafe-nayme' AND "dados"->>'tipo' = 'DEVOLUCAO';
