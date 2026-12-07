-- CAFES A FIXAR: 4 linhas de 2023 com SALDO 0 na planilha, mas QUANT. + FIXADAS diferente de zero
-- (diferenca de 18,11 sc no saldo a fixar). Por decisao do usuario, FIXADAS = -QUANT. A FIXAR, zerando o saldo.
UPDATE "hedge_registros"
SET "dados" = "dados"
      || jsonb_build_object('fixadas', -(("dados"->>'qtdAFixar')::numeric))
      || jsonb_build_object('fixacoes', 'Saldo zerado em 07/12/2026 para igualar a planilha (FIXADAS era ' || COALESCE("dados"->>'fixadas', '0') || ').'),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "aba" = 'cafes-a-fixar-nayme' AND "dados"->>'status' = 'A FIXAR' AND (
     ("ordem" = 18 AND "dados"->>'produtor' = 'JOSE GONÇALVES DA CUNHA' AND ("dados"->>'qtdAFixar')::numeric = -7.05)
  OR ("ordem" = 19 AND "dados"->>'produtor' = 'JOSE GONÇALVES DA CUNHA' AND ("dados"->>'qtdAFixar')::numeric = -8.7)
  OR ("ordem" = 23 AND "dados"->>'produtor' = 'EDVALDO LOPES FERNANDES' AND ("dados"->>'qtdAFixar')::numeric = -4.62)
  OR ("ordem" = 31 AND "dados"->>'produtor' = 'PAULO FIRMINO/SIDNEY' AND ("dados"->>'qtdAFixar')::numeric = -0.37)
);
