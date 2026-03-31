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
    const { campanha, socio } = req.query;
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

    if (campanha) {
      query += ` AND RIGHT(M.Campanha, 4) = @campanha`;
    }
    if (socio) {
      query += ` AND M.CodSocio = @socio`;
    }

    query += ` ORDER BY M.DataMovimento DESC`;

    const request = pool.request();
    if (campanha) request.input('campanha', sql.VarChar, campanha);
    if (socio) request.input('socio', sql.VarChar, socio);

    let result = await request.query(query);
    res.json(result.recordset || []);
  } catch (err) {
    console.error('SQL Error:', err);
    res.status(500).json({ error: 'Erro ao consultar base de dados: ' + err.message });
  }
});

app.get('/api/filters', async (req, res) => {
  try {
    const pool = await poolPromise;
    
    const campanhas = await pool.request().query(`
      SELECT DISTINCT RIGHT(M.Campanha, 4) as Campanha 
      FROM [VIN_RececaoUvaMovimentos] M
      WHERE M.[MovimentoAnulado] = '0' AND (RIGHT(M.Campanha, 4) >= '2021')
      ORDER BY Campanha DESC
    `);
    
    const socios = await pool.request().query(`
      SELECT DISTINCT M.[CodSocio], F.[Nome] 
      FROM [VIN_RececaoUvaMovimentos] M 
      INNER JOIN [Fornecedores] F ON F.[Fornecedor] = M.[CodSocio] 
      WHERE M.[MovimentoAnulado] = '0' AND (RIGHT(M.Campanha, 4) >= '2021')
      ORDER BY F.[Nome]
    `);

    res.json({
      campanhas: (campanhas.recordset || []).map(r => r.Campanha),
      socios: socios.recordset || []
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
