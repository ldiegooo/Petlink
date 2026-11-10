import { useMemo, useState } from 'react';
import {
  PawPrint,
  Search,
  MapPin,
  Heart,
  Menu,
  X,
  ArrowRight,
  ShieldCheck,
  Camera,
  MapPinned,
  BellRing,
  PlusCircle,
  Eye,
  CheckCircle2,
  SlidersHorizontal,
  Clock3,
  LocateFixed,
  Upload,
  Info,
  House,
  HandHeart,
  BookOpen,
  ChevronDown
} from 'lucide-react';

const reports = [
  {
    id: 'PT-024',
    status: 'Perdida',
    type: 'Perro',
    name: 'Luna',
    description: 'Perrita golden con una mancha blanca en el pecho. Lleva collar verde.',
    zone: 'Centro, Morelia',
    date: 'Hoy · 10:20 a. m.',
    image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=85',
    tags: ['Dorado', 'Mancha blanca', 'Collar verde'],
    kind: 'lost'
  },
  {
    id: 'PT-023',
    status: 'Visualizada',
    type: 'Perro',
    name: 'Avistamiento de perro',
    description: 'Perro mediano café visto caminando cerca de una plaza. No se pudo confirmar si estaba perdido.',
    zone: 'Chapultepec, Morelia',
    date: 'Hoy · 9:45 a. m.',
    image: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=900&q=85',
    tags: ['Café', 'Mediano', 'Sin confirmar'],
    kind: 'sighting'
  },
  {
    id: 'PT-021',
    status: 'Encontrada',
    type: 'Gato',
    name: 'Gatita naranja',
    description: 'Gatita naranja, tranquila. Está temporalmente resguardada mientras se busca a su familia.',
    zone: 'Las Américas, Morelia',
    date: 'Ayer · 6:15 p. m.',
    image: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=900&q=85',
    tags: ['Naranja', 'Pequeña', 'Resguardada'],
    kind: 'found'
  },
  {
    id: 'PT-019',
    status: 'Perdida',
    type: 'Perro',
    name: 'Rocky',
    description: 'Perro negro de tamaño mediano. Su familia pide ayuda para encontrarlo.',
    zone: 'Camelinas, Morelia',
    date: 'Ayer · 2:30 p. m.',
    image: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=900&q=85',
    tags: ['Negro', 'Mediano', 'Muy sociable'],
    kind: 'lost'
  }
];

const links = [
  ['Reportes', '#reportes'],
  ['Cómo ayudar', '#como-ayudar'],
  ['Adopción', '#adopcion']
];

function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="header">
      <a className="brand" href="#inicio">
        <span className="brandicon">
          <PawPrint />
        </span>
        <span>
          PET<span className="brandgreen">LINK</span>
          <small>Cada huella merece volver a casa</small>
        </span>
      </a>
      <button
        className="mobilemenu"
        onClick={() => setOpen(!open)}
        aria-label="Abrir menú"
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav className={open ? 'nav open' : 'nav'}>
        {links.map(([t, h]) => (
          <a key={t} href={h} onClick={() => setOpen(false)}>
            {t}
          </a>
        ))}
      </nav>
      <a className="navcta" href="#reportes">
        Buscar reportes <Search size={16} />
      </a>
    </header>
  );
}

function ReportCard({ report, onOpen }) {
  return (
    <article className="report-card">
      <div className="report-photo">
        <img
          src={report.image}
          alt={`Imagen ilustrativa: ${report.name}`}
          loading="lazy"
        />
        <span className={`status status-${report.kind}`}>{report.status}</span>
        <span className="report-id">{report.id}</span>
      </div>
      <div className="report-body">
        <div className="report-title-row">
          <h3>{report.name}</h3>
          <span className="species-pill">{report.type}</span>
        </div>
        <p>{report.description}</p>
        <div className="report-meta">
          <span>
            <MapPin size={14} />
            {report.zone}
          </span>
          <span>
            <Clock3 size={14} />
            {report.date}
          </span>
        </div>
        <div className="tag-row">
          {report.tags.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <button className="textlink" onClick={() => onOpen(report)}>
          Ver reporte <ArrowRight size={15} />
        </button>
      </div>
    </article>
  );
}

function ReportModal({ mode, close }) {
  const [submitted, setSubmitted] = useState(false);
  const [photoName, setPhotoName] = useState('');

  if (!mode) return null;

  const config = {
    lost: {
      title: 'Reportar mascota perdida',
      subtitle: 'Comparte los datos que puedan ayudar a reconocerla.',
      button: 'Crear reporte',
      icon: <Heart />
    },
    found: {
      title: 'Reportar mascota encontrada',
      subtitle: 'Cuéntanos dónde está y si se encuentra a salvo.',
      button: 'Publicar hallazgo',
      icon: <PawPrint />
    },
    sighting: {
      title: 'Reportar avistamiento',
      subtitle: '¿Viste una mascota que podría estar perdida? Una pista puede hacer la diferencia.',
      button: 'Enviar avistamiento',
      icon: <Eye />
    }
  }[mode];

  return (
    <div className="backdrop" onClick={close}>
      <section
        className="modal report-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close" onClick={close} aria-label="Cerrar">
          <X />
        </button>
        {submitted ? (
          <div className="submitted">
            <span className="submitted-icon">
              <CheckCircle2 size={34} />
            </span>
            <h2>¡Gracias por ayudar!</h2>
            <p>
              Este prototipo no publica reportes en un servidor todavía. En la
              versión funcional, tu información se revisaría y podría generar
              alertas de posibles coincidencias.
            </p>
            <button className="primary full" onClick={close}>
              Entendido
            </button>
          </div>
        ) : (
          <div className="modalbody">
            <span className="eyebrow">
              {config.icon} PETLINK · REPORTES COMUNITARIOS
            </span>
            <h2>{config.title}</h2>
            <p>{config.subtitle}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSubmitted(true);
              }}
              className="report-form"
            >
              <label>
                Nombre o descripción breve
                <input
                  required
                  placeholder={
                    mode === 'sighting'
                      ? 'Ej. Perro café visto caminando'
                      : 'Ej. Luna, perrita café'
                  }
                />
              </label>
              <div className="form-row">
                <label>
                  Especie
                  <select defaultValue="Perro">
                    <option>Perro</option>
                    <option>Gato</option>
                    <option>Otro</option>
                  </select>
                </label>
                <label>
                  Fecha y hora
                  <input required type="datetime-local" />
                </label>
              </div>
              <label>
                Zona aproximada
                <input required placeholder="Ej. Centro, Morelia" />
                <small>No publiques una dirección particular exacta.</small>
              </label>
              <label>
                Características visibles
                <textarea
                  required
                  rows="3"
                  placeholder="Color, tamaño, manchas, collar u otros rasgos..."
                />
              </label>
              <label className="upload-field">
                <Upload size={18} />
                <span>
                  <b>{photoName || 'Añadir fotografía'}</b>
                  <small>
                    Una imagen clara puede ayudar a comparar reportes.
                  </small>
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setPhotoName(e.target.files?.[0]?.name || '')
                  }
                />
              </label>
              <div className="notice">
                <ShieldCheck size={18} />
                La IA podrá sugerir coincidencias, pero las personas deberán
                verificarlas. No se confirma identidad automáticamente.
              </div>
              <button className="primary full" type="submit">
                {config.button} <ArrowRight size={17} />
              </button>
              <small className="fakenote">
                Demostración visual: los datos no se guardan ni se envían.
              </small>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}

function DetailModal({ report, close }) {
  if (!report) return null;

  return (
    <div className="backdrop" onClick={close}>
      <section
        className="modal detail-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close" onClick={close} aria-label="Cerrar">
          <X />
        </button>
        <img src={report.image} alt="Imagen ilustrativa de la mascota" />
        <div className="modalbody">
          <span className={`status status-${report.kind}`}>
            {report.status}
          </span>
          <h2>{report.name}</h2>
          <p>{report.description}</p>
          <p className="location">
            <MapPin size={15} />
            {report.zone} · {report.date}
          </p>
          <div className="tag-row">
            {report.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <div className="notice">
            <Info size={18} />
            Ubicación aproximada. Si crees reconocer a esta mascota, comparte
            información responsablemente y evita publicar datos personales.
          </div>
          <button
            className="primary full"
            onClick={() =>
              alert(
                'Prototipo: el contacto seguro y la verificación se implementarán en una siguiente fase.'
              )
            }
          >
            Tengo información <ArrowRight size={17} />
          </button>
          <small className="fakenote">Reporte ficticio de demostración.</small>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('Todos');
  const [selected, setSelected] = useState(null);
  const [reportMode, setReportMode] = useState(null);
  const [alerts, setAlerts] = useState(false);

  const filtered = useMemo(
    () =>
      reports.filter((r) => {
        const q = query.trim().toLowerCase();
        return (
          (!q ||
            [r.name, r.type, r.zone, r.description, ...r.tags].some((v) =>
              v.toLowerCase().includes(q)
            )) &&
          (kind === 'Todos' || r.status === kind)
        );
      }),
    [query, kind]
  );

  return (
    <>
      <Header />
      <main>
        <section className="hero lost-hero" id="inicio">
          <div className="herocopy">
            <span className="eyebrow">
              <PawPrint size={15} /> UNA RED PARA VOLVER A CASA
            </span>
            <h1>
              Cada huella merece
              <br />
              <em>volver a casa.</em>
            </h1>
            <p>
              Una mascota perdida necesita una comunidad atenta. Reporta,
              comparte un avistamiento y ayuda a conectar pistas para reunir
              familias.
            </p>
            <div className="hero-actions-grid">
              <button
                className="primary"
                onClick={() => setReportMode('lost')}
              >
                <Heart size={18} /> Perdí una mascota <ArrowRight size={16} />
              </button>
              <button
                className="secondary"
                onClick={() => setReportMode('found')}
              >
                <PawPrint size={18} /> Encontré una mascota
              </button>
            </div>
            <button
              className="sighting-link"
              onClick={() => setReportMode('sighting')}
            >
              <Eye size={17} /> Vi una mascota que podría estar perdida{' '}
              <ArrowRight size={15} />
            </button>
            <div className="trust">
              <span>
                <ShieldCheck size={18} />
              </span>
              <div>
                <b>Ayuda con cuidado y respeto</b>
                <small>La ubicación se muestra de forma aproximada.</small>
              </div>
            </div>
          </div>
          <div className="heroart lost-heroart">
            <div className="heroimage">
              <img
                src="https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=1200&q=90"
                alt="Perro acompañado al aire libre, imagen ilustrativa"
              />
            </div>
            <div className="floatnote">
              <span>
                <BellRing size={18} />
              </span>
              <div>
                <b>Alertas de coincidencias</b>
                <small>Una pista puede cambiarlo todo.</small>
              </div>
            </div>
            <div className="stamp">
              <PawPrint />
              <b>
                Juntos
                <br />
                vuelven
              </b>
            </div>
            <i className="spark">✳</i>
          </div>
        </section>

        <section className="how-strip" id="como-ayudar">
          <div className="how-title">
            <span className="eyebrow">CADA PISTA CUENTA</span>
            <h2>
              Una comunidad que
              <br />
              <em>conecta señales.</em>
            </h2>
          </div>
          <div className="how-step">
            <span>
              <Camera />
            </span>
            <b>1. Comparte una foto</b>
            <small>Registra pérdida, hallazgo o avistamiento.</small>
          </div>
          <div className="how-step">
            <span>
              <MapPinned />
            </span>
            <b>2. Conecta por zona</b>
            <small>Compara lugar, fecha y características.</small>
          </div>
          <div className="how-step">
            <span>
              <BellRing />
            </span>
            <b>3. Recibe coincidencias</b>
            <small>La IA sugiere casos para verificar.</small>
          </div>
        </section>

        <section className="section reports-section" id="reportes">
          <div className="sectionhead">
            <div>
              <span className="eyebrow">REPORTES DE LA COMUNIDAD</span>
              <h2>
                Ayúdanos a encontrar
                <br />
                <em>la siguiente pista.</em>
              </h2>
            </div>
            <p>
              Explora reportes y avistamientos. Una coincidencia es solo una
              pista: siempre debe revisarse antes de confirmar que se trata de
              la misma mascota.
            </p>
          </div>
          <div className="tools report-tools">
            <label className="search">
              <Search size={19} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre, rasgos o zona..."
                aria-label="Buscar reportes"
              />
            </label>
            <label className="filter-select">
              <SlidersHorizontal size={17} />
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                aria-label="Filtrar por estado"
              >
                <option>Todos</option>
                <option>Perdida</option>
                <option>Visualizada</option>
                <option>Encontrada</option>
                <option>Reunida con su familia</option>
              </select>
              <ChevronDown size={15} />
            </label>
          </div>
          <div className="resultline">
            <span>
              {filtered.length} {filtered.length === 1 ? 'reporte' : 'reportes'}{' '}
              visibles
            </span>
            <span className="demolabel">DATOS FICTICIOS DE DEMOSTRACIÓN</span>
          </div>
          {filtered.length ? (
            <div className="report-grid">
              {filtered.map((r) => (
                <ReportCard key={r.id} report={r} onOpen={setSelected} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <Search size={27} />
              <h3>No encontramos reportes</h3>
              <p>Prueba con otro término o cambia el filtro.</p>
              <button
                className="secondary"
                onClick={() => {
                  setQuery('');
                  setKind('Todos');
                }}
              >
                Ver todos los reportes
              </button>
            </div>
          )}
          <div className="alert-panel">
            <div className="alert-icon">
              <BellRing size={24} />
            </div>
            <div>
              <b>Recibe alertas de posibles coincidencias</b>
              <p>
                En la versión funcional, PETLINK podrá comparar fotos,
                características, fechas y zonas para sugerir reportes
                compatibles.
              </p>
            </div>
            <button
              className={alerts ? 'secondary' : 'primary'}
              onClick={() => setAlerts(!alerts)}
            >
              {alerts ? 'Alertas activadas en esta demo' : 'Activar alertas'}{' '}
              <ArrowRight size={16} />
            </button>
          </div>
          <p className="demo-disclaimer">
            <Info size={14} /> Las alertas son una demostración visual: no se
            analizan fotos ni se envían notificaciones reales en esta versión.
          </p>
        </section>

        <section className="community section" id="adopcion">
          <div>
            <span className="eyebrow">TAMBIÉN HAY NUEVOS COMIENZOS</span>
            <h2>
              Adopción responsable,
              <br />
              <em>una familia para cada historia.</em>
            </h2>
            <p>
              Cuando quieras ampliar tu familia, explora perfiles de mascotas y
              conoce refugios o rescatistas verificados.
            </p>
            <button
              className="primary"
              onClick={() =>
                alert(
                  'Prototipo: el catálogo de adopción se conserva para la siguiente sección de PETLINK.'
                )
              }
            >
              Explorar adopciones <ArrowRight size={17} />
            </button>
          </div>
          <div className="communityart">
            <img
              src="https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=1000&q=85"
              alt="Persona conviviendo con un perro, imagen ilustrativa"
            />
            <div className="locationcard">
              <House />
              <span>
                <b>Adopción acompañada</b>
                <small>
                  La decisión final corresponde al refugio o rescatista.
                </small>
              </span>
            </div>
          </div>
        </section>

        <section className="resource">
          <span className="resourceicon">
            <BookOpen />
          </span>
          <div>
            <span className="eyebrow">APRENDER TAMBIÉN ES CUIDAR</span>
            <h3>Consejos para ayudar a una mascota en la calle</h3>
            <p>
              Acércate con precaución, evita ponerte en riesgo y solicita apoyo
              si el animal está asustado o herido.
            </p>
          </div>
          <a href="#como-ayudar">
            Cómo ayudar <ArrowRight size={17} />
          </a>
        </section>
      </main>

      <footer className="footer">
        <a className="brand" href="#inicio">
          <span className="brandicon">
            <PawPrint />
          </span>
          <span>
            PET<span className="brandgreen">LINK</span>
            <small>Cada huella merece volver a casa</small>
          </span>
        </a>
        <p>Una comunidad que conecta pistas para reunir familias.</p>
        <small>Prototipo académico · Reportes de demostración</small>
      </footer>

      <ReportModal
        mode={reportMode}
        close={() => setReportMode(null)}
      />
      <DetailModal
        report={selected}
        close={() => setSelected(null)}
      />
    </>
  );
}