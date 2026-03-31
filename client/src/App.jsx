import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Filter, Calendar, User, TrendingUp, Award, Layers, MapPin, Search, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import './App.css';

const API_BASE = 'http://localhost:3001/api';

function App() {
  const [data, setData] = useState([]);
  const [filters, setFilters] = useState({ 
    campanhas: [], 
    socios: [], 
    castas: [], 
    propriedades: [], 
    parcelas: [] 
  });
  const [selectedCampanha, setSelectedCampanha] = useState('');
  const [selectedSocio, setSelectedSocio] = useState('');
  const [selectedCasta, setSelectedCasta] = useState('');
  const [selectedPropriedade, setSelectedPropriedade] = useState('');
  const [selectedParcela, setSelectedParcela] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterError, setFilterError] = useState(null);

  // Fetch filters whenever a parent filter changes
  useEffect(() => {
    fetchFilters();
  }, [selectedCampanha, selectedSocio, selectedCasta, selectedPropriedade]);

  useEffect(() => {
    fetchData();
  }, [selectedCampanha, selectedSocio, selectedCasta, selectedPropriedade, selectedParcela]);

  const fetchFilters = async () => {
     try {
       let url = `${API_BASE}/filters?t=${Date.now()}`;
       if (selectedCampanha) url += `&campanha=${encodeURIComponent(selectedCampanha)}`;
       if (selectedSocio) url += `&socio=${encodeURIComponent(selectedSocio)}`;
       if (selectedCasta) url += `&casta=${encodeURIComponent(selectedCasta)}`;
       if (selectedPropriedade) url += `&propriedade=${encodeURIComponent(selectedPropriedade)}`;
       
       const res = await fetch(url);
       const json = await res.json();
       
       if (json.error) {
         setFilterError(json.error);
       } else {
         setFilters({
           campanhas: Array.isArray(json.campanhas) ? json.campanhas : [],
           socios: Array.isArray(json.socios) ? json.socios : [],
           castas: Array.isArray(json.castas) ? json.castas : [],
           propriedades: Array.isArray(json.propriedades) ? json.propriedades : [],
           parcelas: Array.isArray(json.parcelas) ? json.parcelas : []
         });
         setFilterError(null);
       }
     } catch (err) {
       setFilterError('Erro de rede ao carregar filtros.');
     }
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      let params = new URLSearchParams();
      if (selectedCampanha) params.append('campanha', selectedCampanha);
      if (selectedSocio) params.append('socio', selectedSocio);
      if (selectedCasta) params.append('casta', selectedCasta);
      if (selectedPropriedade) params.append('propriedade', selectedPropriedade);
      if (selectedParcela) params.append('parcela', selectedParcela);
      
      const res = await fetch(`${API_BASE}/data?${params.toString()}`);
      const json = await res.json();
      
      if (json.error) {
        setError(json.error);
        setData([]);
      } else {
        setData(Array.isArray(json) ? json : []);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Não foi possível ligar ao servidor de dados.');
    } finally {
      setLoading(false);
    }
  };

  const kpis = {
    kilos: Array.isArray(data) ? data.reduce((acc, curr) => acc + (curr.Kilos || 0), 0) : 0,
    grauMedio: (Array.isArray(data) && data.length > 0) ? (data.reduce((acc, curr) => acc + (curr.Grau || 0), 0) / data.length) : 0,
    taloes: Array.isArray(data) ? data.length : 0,
    sociosActivos: Array.isArray(data) ? new Set(data.map(d => d['Código do Sócio'])).size : 0
  };

  const formatNumber = (num) => new Intl.NumberFormat('pt-PT').format(num.toFixed(2));
  const formatDate = (dateStr) => {
    try {
      return format(new Date(dateStr), 'yyyy/MM/dd');
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="logo-container">
          <LayoutDashboard className="logo-icon" size={32} />
          <span className="logo-text">PRIADEGA</span>
        </div>

        <div className="filter-group">
          <label className="filter-label"><Calendar size={14} style={{marginRight: '8px'}} /> Campanha</label>
          <select value={selectedCampanha} onChange={(e) => {
            setSelectedCampanha(e.target.value);
            setSelectedSocio('');
            setSelectedCasta('');
            setSelectedPropriedade('');
            setSelectedParcela('');
          }}>
            <option value="">Todas as Campanhas</option>
            {filters.campanhas.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label"><User size={14} style={{marginRight: '8px'}} /> Sócio</label>
          <select value={selectedSocio} onChange={(e) => {
            setSelectedSocio(e.target.value);
            setSelectedCasta('');
            setSelectedPropriedade('');
            setSelectedParcela('');
          }}>
            <option value="">Todos os Sócios</option>
            {filters.socios.map(s => (
              <option key={s.CodSocio} value={s.CodSocio}>{s.Nome} - {s.CodSocio}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label"><Award size={14} style={{marginRight: '8px'}} /> Casta</label>
          <select value={selectedCasta} onChange={(e) => {
            setSelectedCasta(e.target.value);
            setSelectedPropriedade('');
            setSelectedParcela('');
          }}>
            <option value="">Todas as Castas</option>
            {filters.castas.map(c => (
              <option key={c.Codigo} value={c.Codigo}>{c.Descricao}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label"><Layers size={14} style={{marginRight: '8px'}} /> Propriedade</label>
          <select value={selectedPropriedade} onChange={(e) => {
            setSelectedPropriedade(e.target.value);
            setSelectedParcela('');
          }}>
            <option value="">Todas as Propriedades</option>
            {filters.propriedades.map(p => (
              <option key={p.CodPropriedade} value={p.CodPropriedade}>{p.Descricao}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label"><MapPin size={14} style={{marginRight: '8px'}} /> Parcela</label>
          <select value={selectedParcela} onChange={(e) => setSelectedParcela(e.target.value)}>
            <option value="">Todas as Parcelas</option>
            {filters.parcelas.map(p => (
              <option key={p.CodParcela} value={p.CodParcela}>{p.Descricao}</option>
            ))}
          </select>
        </div>

        {filterError && (
          <div style={{marginTop: '1rem', color: '#ff8a8a', fontSize: '0.75rem', padding: '0.5rem', background: 'rgba(255,0,0,0.1)', borderRadius: '8px'}}>
            ⚠️ {filterError}
          </div>
        )}

        <div style={{marginTop: 'auto', color: 'var(--text-muted)', fontSize: '0.75rem', textAlign: 'center', padding: '1rem 0'}}>
          Vindima Dashboard v1.1
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <header className="header animate-fade">
          <div className="header-title">
            <p>Análise de Dados</p>
            <h1>Recepção de Uva</h1>
          </div>
          <div className="header-title" style={{textAlign: 'right'}}>
            <p>Última Atualização</p>
            <span style={{color: 'var(--accent-primary)', fontWeight: '600'}}>{format(new Date(), 'HH:mm:ss')}</span>
          </div>
        </header>

        {/* KPI Row */}
        <section className="kpi-row">
          <div className="kpi-card animate-fade" style={{animationDelay: '0.1s'}}>
            <div className="kpi-label">TOTAL KILOS</div>
            <div className="kpi-value badge-kilos">{new Intl.NumberFormat('pt-PT').format(kpis.kilos)} kg</div>
          </div>
          <div className="kpi-card animate-fade" style={{animationDelay: '0.2s'}}>
            <div className="kpi-label">GRAU MÉDIO</div>
            <div className="kpi-value badge-grau">{kpis.grauMedio.toFixed(2)}º</div>
          </div>
          <div className="kpi-card animate-fade" style={{animationDelay: '0.3s'}}>
            <div className="kpi-label">Nº DE TALÕES</div>
            <div className="kpi-value">{kpis.taloes}</div>
          </div>
          <div className="kpi-card animate-fade" style={{animationDelay: '0.4s'}}>
            <div className="kpi-label">SÓCIOS ACTIVOS</div>
            <div className="kpi-value">{kpis.sociosActivos}</div>
          </div>
        </section>

        {/* Data Table */}
        <div className="table-container animate-fade" style={{animationDelay: '0.5s'}}>
          {error ? (
            <div style={{padding: '4rem', textAlign: 'center', color: '#ef4444'}}>
              <div style={{fontWeight: 'bold', marginBottom: '0.5rem'}}>Erro de Conexão</div>
              <div style={{fontSize: '0.875rem', opacity: 0.8}}>{error}</div>
            </div>
          ) : loading ? (
            <div style={{padding: '4rem', textAlign: 'center', color: 'var(--text-muted)'}}>
              A carregar dados...
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Sócio</th>
                  <th>Data</th>
                  <th>Descrição UVA</th>
                  <th style={{textAlign: 'right'}}>Kilos</th>
                  <th style={{textAlign: 'right'}}>Grau</th>
                  <th>Casta</th>
                  <th>Propriedade</th>
                  <th>Parcela</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row, index) => (
                  <tr key={index}>
                    <td style={{fontWeight: '500'}}>{row.Nome}</td>
                    <td style={{color: 'var(--text-muted)'}}>{formatDate(row['Data do Movimento'])}</td>
                    <td>{row['Descrição UVA']}</td>
                    <td style={{textAlign: 'right', fontWeight: '600', color: 'var(--accent-secondary)'}}>{new Intl.NumberFormat('pt-PT').format(row.Kilos)}</td>
                    <td style={{textAlign: 'right', fontWeight: '600', color: 'var(--accent-warning)'}}>{row.Grau}º</td>
                    <td>{row.Casta}</td>
                    <td>{row.Propriedade}</td>
                    <td>{row.Parcela}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!loading && !error && Array.isArray(data) && data.length === 0 && (
            <div style={{padding: '4rem', textAlign: 'center', color: 'var(--text-muted)'}}>
              Sem dados para os filtros selecionados.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
