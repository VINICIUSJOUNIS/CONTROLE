-- O campo PADRAO de Venda MI, Vendas ME e Cafes a fixar passa a usar o cadastro de padroes
-- (como Compras), com a opcao de cadastrar um padrao novo. Os padroes ja usados nessas abas
-- entram no cadastro com o texto exato do lancamento, para continuarem selecionaveis.
INSERT INTO "hedge_registros" ("id", "aba", "ordem", "dados", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'cadastro:padroes',
       (SELECT COALESCE(MAX("ordem"), 0) FROM "hedge_registros" WHERE "aba" = 'cadastro:padroes') + ROW_NUMBER() OVER (ORDER BY n.nome),
       jsonb_build_object('nome', n.nome), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT "dados"->>'padrao' AS nome
  FROM "hedge_registros"
  WHERE "aba" IN ('venda-mi', 'vendas-merc-externo-nayme', 'cafes-a-fixar-nayme')
    AND COALESCE(TRIM("dados"->>'padrao'), '') <> ''
) n
WHERE NOT EXISTS (
  SELECT 1 FROM "hedge_registros" c WHERE c."aba" = 'cadastro:padroes' AND c."dados"->>'nome' = n.nome
);
