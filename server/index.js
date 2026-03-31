const express = require('express');
const sql = require('mssql');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const config = {
  user: 'sa',
  password: 'Pr1mav3r@',
  server: '192.168.109.8',
  database: 'PRIADEGA',
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

const poolPromise = new sql.ConnectionPool(config)
  .connect()
  .then(pool => {
    console.log('Connected to MSSQL');
    return pool;
  })
  .catch(err => {
    console.error('Database Connection Failed! ', err);
    return Promise.reject(err);
  });

app.get('/api/data', async (req, res) => {
  try {
    const { campanha, socio, casta, propriedade, parcela } = req.query;
    const pool = await poolPromise;
    
    let query = `
      select m.IDRececaoUvaMovimento as Recepção,RIGHT(M.Campanha,4) as Campanha,M.DataMovimento as [Data do Movimento],M.CodSocio as [Código do Sócio],F.Nome as [Nome],M.TipoUva as [Código UVA],A.Descricao as [Descrição UVA],m.grau as Grau,M.PesoLiquido as Kilos,PV.Descricao as [Colheita],M.ValorizacaoValorUnitario as [Valor/kg],M.ValorizacaoCustosCriteriosMultiplos as [Critérios Múltiplos],M.ValorizacaoTotalUva as [Total UVA],M.ValorizacaoTotalTalao as [Total Talão],P.Descricao as Propriedade,PAR.Descricao as Parcela,PAR.AreaCategoriasProducao as Área,C.Descricao as Casta,A.CDU_Cor as Côr
      from VIN_RececaoUvaMovimentos M
      inner join Fornecedores F on F.Fornecedor=M.codsocio
      inner join Artigo A on A.Artigo = M.TipoUva
      inner join Familias FA on FA.Familia=A.Familia
      inner join SubFamilias SA on SA.Familia=A.Familia and SA.SubFamilia=A.SubFamilia
      inner join Marcas MA on MA.Marca=A.Marca
      inner join VIN_Castas C on C.Codigo=A.CDU_Casta
      inner join VIN_ProcessoVindima PV on PV.Codigo=M.ProcessoVindima
      inner join VIN_RececaoUvaParcelas PA on PA.IDRececaoUvaMovimento=M.IDRececaoUvaMovimento
      inner join VIN_Propriedades P on P.CodPropriedade=PA.CodPropriedade and P.CodSocio=M.CodSocio
      inner join VIN_Parcelas PAR on PAR.CodParcela=PA.CodParcela and PAR.CodPropriedade=PA.CodPropriedade and PAR.CodSocio=M.CodSocio
      where M.MovimentoAnulado='0'
    `;

    const request = pool.request();

    if (campanha) {
      query += ` AND RIGHT(M.Campanha, 4) = @campanha`;
      request.input('campanha', sql.VarChar, campanha);
    }
    if (socio) {
      query += ` AND M.CodSocio = @socio`;
      request.input('socio', sql.VarChar, socio);
    }
    if (casta) {
      query += ` AND A.CDU_Casta = @casta`;
      request.input('casta', sql.VarChar, casta);
    }
    if (propriedade) {
      query += ` AND PA.CodPropriedade = @propriedade`;
      request.input('propriedade', sql.VarChar, propriedade);
    }
    if (parcela) {
      query += ` AND PA.CodParcela = @parcela`;
      request.input('parcela', sql.VarChar, parcela);
    }

    query += ` ORDER BY M.DataMovimento DESC`;

    let result = await request.query(query);
    res.json(result.recordset || []);
  } catch (err) {
    console.error('SQL Error:', err);
    res.status(500).json({ error: 'Erro ao consultar base de dados: ' + err.message });
  }
});

app.get('/api/filters', async (req, res) => {
  try {
    const { campanha, socio, casta, propriedade } = req.query;
    const pool = await poolPromise;
    
    // Campanhas (Always all >= 2021)
    const campanhasResult = await pool.request().query(`
      SELECT DISTINCT RIGHT(M.Campanha, 4) as Campanha 
      FROM [VIN_RececaoUvaMovimentos] M
      WHERE M.[MovimentoAnulado] = '0' AND (RIGHT(M.Campanha, 4) >= '2021')
      ORDER BY Campanha DESC
    `);
    
    // Socios (Filtered by Campanha)
    let sociosQuery = `
      SELECT DISTINCT M.[CodSocio], F.[Nome] 
      FROM [VIN_RececaoUvaMovimentos] M 
      INNER JOIN [Fornecedores] F ON F.[Fornecedor] = M.[CodSocio] 
      WHERE M.[MovimentoAnulado] = '0' AND (RIGHT(M.Campanha, 4) >= '2021')
    `;
    const sociosRequest = pool.request();
    if (campanha) {
      sociosQuery += ` AND RIGHT(M.Campanha, 4) = @campanha`;
      sociosRequest.input('campanha', sql.VarChar, campanha);
    }
    sociosQuery += ` ORDER BY F.[Nome]`;
    const sociosResult = await sociosRequest.query(sociosQuery);

    // Castas (Filtered by Campanha, Socio)
    let castasQuery = `
      SELECT DISTINCT C.Codigo, C.Descricao 
      FROM [VIN_RececaoUvaMovimentos] M
      INNER JOIN [Artigo] A ON A.Artigo = M.TipoUva
      INNER JOIN [VIN_Castas] C ON C.Codigo = A.CDU_Casta
      WHERE M.[MovimentoAnulado] = '0'
    `;
    const castasRequest = pool.request();
    if (campanha) {
      castasQuery += ` AND RIGHT(M.Campanha, 4) = @campanha`;
      castasRequest.input('campanha', sql.VarChar, campanha);
    }
    if (socio) {
      castasQuery += ` AND M.CodSocio = @socio`;
      castasRequest.input('socio', sql.VarChar, socio);
    }
    castasQuery += ` ORDER BY C.Descricao`;
    const castasResult = await castasRequest.query(castasQuery);

    // Propriedades (Filtered by Campanha, Socio, Casta)
    let propsQuery = `
      SELECT DISTINCT P.CodPropriedade, P.Descricao 
      FROM [VIN_RececaoUvaMovimentos] M
      INNER JOIN [Artigo] A ON A.Artigo = M.TipoUva
      INNER JOIN [VIN_RececaoUvaParcelas] PA ON PA.IDRececaoUvaMovimento = M.IDRececaoUvaMovimento
      INNER JOIN [VIN_Propriedades] P ON P.CodPropriedade = PA.CodPropriedade AND P.CodSocio = M.CodSocio
      WHERE M.[MovimentoAnulado] = '0'
    `;
    const propsRequest = pool.request();
    if (campanha) {
      propsQuery += ` AND RIGHT(M.Campanha, 4) = @campanha`;
      propsRequest.input('campanha', sql.VarChar, campanha);
    }
    if (socio) {
      propsQuery += ` AND M.CodSocio = @socio`;
      propsRequest.input('socio', sql.VarChar, socio);
    }
    if (casta) {
      propsQuery += ` AND A.CDU_Casta = @casta`;
      propsRequest.input('casta', sql.VarChar, casta);
    }
    propsQuery += ` ORDER BY P.Descricao`;
    const propsResult = await propsRequest.query(propsQuery);

    // Parcelas (Filtered by Campanha, Socio, Casta, Propriedade)
    let parcelasQuery = `
      SELECT DISTINCT PAR.CodParcela, PAR.Descricao 
      FROM [VIN_RececaoUvaMovimentos] M
      INNER JOIN [Artigo] A ON A.Artigo = M.TipoUva
      INNER JOIN [VIN_RececaoUvaParcelas] PA ON PA.IDRececaoUvaMovimento = M.IDRececaoUvaMovimento
      INNER JOIN [VIN_Parcelas] PAR ON PAR.CodParcela = PA.CodParcela AND PAR.CodPropriedade = PA.CodPropriedade AND PAR.CodSocio = M.CodSocio
      WHERE M.[MovimentoAnulado] = '0'
    `;
    const parcelasRequest = pool.request();
    if (campanha) {
      parcelasQuery += ` AND RIGHT(M.Campanha, 4) = @campanha`;
      parcelasRequest.input('campanha', sql.VarChar, campanha);
    }
    if (socio) {
      parcelasQuery += ` AND M.CodSocio = @socio`;
      parcelasRequest.input('socio', sql.VarChar, socio);
    }
    if (casta) {
      parcelasQuery += ` AND A.CDU_Casta = @casta`;
      parcelasRequest.input('casta', sql.VarChar, casta);
    }
    if (propriedade) {
      parcelasQuery += ` AND PA.CodPropriedade = @propriedade`;
      parcelasRequest.input('propriedade', sql.VarChar, propriedade);
    }
    parcelasQuery += ` ORDER BY PAR.Descricao`;
    const parcelasResult = await parcelasRequest.query(parcelasQuery);

    res.json({
      campanhas: (campanhasResult.recordset || []).map(r => r.Campanha),
      socios: sociosResult.recordset || [],
      castas: castasResult.recordset || [],
      propriedades: propsResult.recordset || [],
      parcelas: parcelasResult.recordset || []
    });
  } catch (err) {
    console.error('Filters Error:', err);
    res.status(500).json({ error: 'Erro ao carregar filtros: ' + err.message });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
