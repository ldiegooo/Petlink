import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  Lock,
  MapPin,
  PawPrint,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AiMatchSuggestionsResponse,
  AiPetSex,
  AiReportType,
} from '../../types/ai';
import type { PetReport } from '../../types/report';
import {
  AI_MATCH_LIMITS,
  AiApiError,
  isReportEligibleForAi,
  requestAiMatchSuggestions,
} from '../../services/aiService';
import { LocationPickerMap } from '../map/LocationPickerMap';
import { DEFAULT_MAP_CENTER } from '../../utils/geoUtils';

interface AiMatchSuggestionsModalProps {
  isOpen: boolean;
  sourceReport?: PetReport | null;
  availableReports?: PetReport[];
  onClose: () => void;
  onRequireAuth: () => void;
  onSelectMatchedReport?: (report: PetReport) => void;
}

const DEFAULT_ETHICAL_DISCLAIMER =
  'AVISO DE SALVAGUARDA ÉTICA (RF-31, RB-24): Las sugerencias generadas por el módulo de asistencia de IA son estrictamente orientativas y no concluyentes. La IA no identifica de manera definitiva a una mascota, no confirma reunificaciones familiares, no rechaza evidencias por sí sola ni toma decisiones administrativas. Toda posible coincidencia requiere verificación humana.';

function getCurrentLocalDateTimeInput(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export const AiMatchSuggestionsModal = ({
  isOpen,
  sourceReport = null,
  availableReports = [],
  onClose,
  onRequireAuth,
  onSelectMatchedReport,
}: AiMatchSuggestionsModalProps) => {
  const { hasRealSession, loading: authLoading } = useAuth();

  const [mode, setMode] = useState<'report' | 'attributes'>(
    sourceReport ? 'report' : 'attributes'
  );
  const [limit, setLimit] = useState<number>(AI_MATCH_LIMITS.defaultLimit);

  // Estado del formulario de búsqueda asistida por atributos
  const [tipoReporte, setTipoReporte] = useState<AiReportType>('PERDIDA');
  const [especie, setEspecie] = useState<string>('Perro');
  const [raza, setRaza] = useState<string>('');
  const [color, setColor] = useState<string>('');
  const [tamano, setTamano] = useState<string>('');
  const [sexo, setSexo] = useState<AiPetSex | ''>('');
  const [caracteristicas, setCaracteristicas] = useState<string>('');
  const [descripcion, setDescripcion] = useState<string>('');
  const [fechaEvento, setFechaEvento] = useState<string>(() =>
    getCurrentLocalDateTimeInput()
  );
  const [coords, setCoords] = useState<[number, number]>(DEFAULT_MAP_CENTER); // [lat, lng]

  // Estado de consulta, respuesta y rate limit 429
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AiMatchSuggestionsResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | undefined>(undefined);
  const [rateLimitSecondsLeft, setRateLimitSecondsLeft] = useState<number>(0);

  const autoQueriedReportIdRef = useRef<string | null>(null);
  const inFlightRef = useRef<boolean>(false);

  const reportEligible = useMemo(
    () => (sourceReport ? isReportEligibleForAi(sourceReport) : false),
    [sourceReport]
  );

  // Temporizador regresivo en vivo para HTTP 429
  useEffect(() => {
    if (rateLimitSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setRateLimitSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rateLimitSecondsLeft]);

  const executeQuery = useCallback(
    async (payload: Parameters<typeof requestAiMatchSuggestions>[0]) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setIsLoading(true);
      setErrorMessage(null);
      setErrorStatus(undefined);

      try {
        const data = await requestAiMatchSuggestions(payload);
        setResult(data);
      } catch (err) {
        if (err instanceof AiApiError) {
          setErrorMessage(err.message);
          setErrorStatus(err.status);
          if (err.status === 429) {
            setRateLimitSecondsLeft(
              err.retryAfterSeconds ?? AI_MATCH_LIMITS.defaultRetryAfterSeconds
            );
          }
        } else {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'No se pudieron obtener sugerencias orientativas.'
          );
        }
      } finally {
        inFlightRef.current = false;
        setIsLoading(false);
      }
    },
    []
  );

  // Inicializar estado al abrir modal o cambiar reporte origen
  useEffect(() => {
    if (!isOpen) {
      autoQueriedReportIdRef.current = null;
      return;
    }

    setResult(null);
    setErrorMessage(null);
    setErrorStatus(undefined);
    setLimit(AI_MATCH_LIMITS.defaultLimit);

    if (sourceReport) {
      setMode('report');
      setTipoReporte(
        sourceReport.tipoReporte ??
          (sourceReport.kind === 'found' ? 'ENCONTRADA' : 'PERDIDA')
      );
      setEspecie(sourceReport.species || 'Perro');
      setDescripcion(sourceReport.description || '');
      if (sourceReport.coordinates) {
        setCoords([sourceReport.coordinates.lat, sourceReport.coordinates.lng]);
      } else {
        setCoords(DEFAULT_MAP_CENTER);
      }
      if (sourceReport.fechaEvento) {
        const dt = new Date(sourceReport.fechaEvento);
        if (!Number.isNaN(dt.getTime())) {
          setFechaEvento(
            new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16)
          );
        }
      }
    } else {
      setMode('attributes');
      setTipoReporte('PERDIDA');
      setEspecie('Perro');
      setRaza('');
      setColor('');
      setTamano('');
      setSexo('');
      setCaracteristicas('');
      setDescripcion('');
      setFechaEvento(getCurrentLocalDateTimeInput());
      setCoords(DEFAULT_MAP_CENTER);
    }
  }, [isOpen, sourceReport]);

  // Consulta automática controlada cuando se abre desde un reporte activo elegible
  useEffect(() => {
    if (
      !isOpen ||
      authLoading ||
      !hasRealSession ||
      mode !== 'report' ||
      !sourceReport ||
      !reportEligible ||
      rateLimitSecondsLeft > 0
    ) {
      return;
    }

    if (autoQueriedReportIdRef.current === sourceReport.id) return;
    autoQueriedReportIdRef.current = sourceReport.id;

    void executeQuery({
      reporteId: sourceReport.id,
      limit: AI_MATCH_LIMITS.defaultLimit,
    });
  }, [
    isOpen,
    authLoading,
    hasRealSession,
    mode,
    sourceReport,
    reportEligible,
    rateLimitSecondsLeft,
    executeQuery,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const isRateLimited = rateLimitSecondsLeft > 0;
  const maxLocalDateTime = getCurrentLocalDateTimeInput();
  const descriptionLen = descripcion.trim().length;

  const handleRunReportQuery = () => {
    if (!sourceReport || !reportEligible || isLoading || isRateLimited) return;
    void executeQuery({
      reporteId: sourceReport.id,
      limit,
    });
  };

  const handleSubmitAttributes = (e: FormEvent) => {
    e.preventDefault();
    if (isLoading || isRateLimited) return;

    if (!hasRealSession) {
      onClose();
      onRequireAuth();
      return;
    }

    void executeQuery({
      tipoReporte,
      mascota: {
        especie: especie.trim(),
        raza: raza.trim() || undefined,
        color: color.trim() || undefined,
        tamano: tamano.trim() || undefined,
        sexo: sexo || undefined,
        caracteristicasDistintivas: caracteristicas.trim() || undefined,
      },
      ubicacion: {
        type: 'Point',
        // GeoJSON: [longitud, latitud]
        coordinates: [coords[1], coords[0]],
      },
      fechaEvento: fechaEvento ? new Date(fechaEvento).toISOString() : undefined,
      descripcion: descripcion.trim() || undefined,
      limit,
    });
  };

  const activeDisclaimer =
    result?.safeguards.disclaimer ?? DEFAULT_ETHICAL_DISCLAIMER;

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/60 backdrop-blur-xs flex p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={() => {
        if (!isLoading) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl relative m-auto my-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-match-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isLoading}
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar sugerencias de IA"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Encabezado */}
        <div className="px-6 sm:px-7 pt-6 pb-4 border-b border-gray-100 bg-indigo-50/50">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Asistencia Orientativa de IA (RF-31, RB-24)</span>
          </div>
          <h2
            id="ai-match-modal-title"
            className="text-xl sm:text-2xl font-extrabold text-gray-900 pr-10"
          >
            {mode === 'report' && sourceReport
              ? `Posibles coincidencias para «${sourceReport.name}»`
              : 'Búsqueda asistida de coincidencias con IA'}
          </h2>
          <p className="text-xs text-gray-600 mt-1">
            Compara especie, rasgos físicos, proximidad geográfica (radio de referencia inicial de 3 km) y fechas entre reportes activos perdidos y encontrados.
          </p>

          {/* Selector de modo si se abrió desde un reporte */}
          {sourceReport && (
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => setMode('report')}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  mode === 'report'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Desde este reporte
              </button>
              <button
                type="button"
                onClick={() => setMode('attributes')}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  mode === 'attributes'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Ajustar atributos manualmente
              </button>
            </div>
          )}
        </div>

        <div className="p-6 sm:p-7 space-y-5 max-h-[76vh] overflow-y-auto">
          {/* Banner obligatorio de salvaguardas éticas (RF-31, RB-24) */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 space-y-1.5">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed font-medium">{activeDisclaimer}</p>
            </div>
            {result?.safeguards.thresholdPendingDecision && (
              <p className="text-[11px] text-indigo-800/90 pl-6">
                {result.safeguards.thresholdPendingDecision}
              </p>
            )}
          </div>

          {authLoading ? (
            <div className="py-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Verificando sesión...</span>
            </div>
          ) : !hasRealSession ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-lg font-bold text-gray-900">
                  Inicia sesión para consultar sugerencias de IA
                </h3>
                <p className="text-sm text-gray-600">
                  Por seguridad y control de uso responsable, el servicio de coincidencias orientativas requiere una cuenta autenticada en PETLINK.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
                >
                  Iniciar sesión
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Banner de rate limit HTTP 429 con temporizador en vivo */}
              {isRateLimited && (
                <div
                  className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5"
                  role="alert"
                >
                  <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-extrabold">
                      Límite temporal de consultas alcanzado (HTTP 429)
                    </p>
                    <p>
                      Para prevenir abuso del servicio de IA, espera{' '}
                      <strong>{rateLimitSecondsLeft} s</strong> antes de volver a consultar.
                    </p>
                  </div>
                </div>
              )}

              {/* Otros errores reales del servidor */}
              {errorMessage && errorStatus !== 429 && (
                <div
                  className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start justify-between gap-3"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                  {mode === 'report' && reportEligible && !isRateLimited && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleRunReportQuery}
                      className="font-bold underline text-rose-900 shrink-0"
                    >
                      Reintentar
                    </button>
                  )}
                </div>
              )}

              {/* Controles de Modo 1: Desde reporte activo */}
              {mode === 'report' && sourceReport && (
                <>
                  {!reportEligible ? (
                    <div
                      className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5"
                      role="alert"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        Las sugerencias orientativas por reporte solo aplican a reportes reales con publicación <strong>ACTIVO</strong> y caso aún abierto (no reunificados ni demostrativos). Puedes usar el modo «Ajustar atributos manualmente» para hacer una consulta general.
                      </span>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-gray-700 space-y-0.5">
                        <p className="font-bold text-gray-900">
                          Reporte base: {sourceReport.name} ({sourceReport.species})
                        </p>
                        <p className="text-gray-500">
                          Buscando coincidencias en reportes activos de tipo complementario (
                          {sourceReport.tipoReporte === 'ENCONTRADA' ||
                          sourceReport.kind === 'found'
                            ? 'PERDIDA'
                            : 'ENCONTRADA'}
                          ).
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                          <span>Máx. sugerencias:</span>
                          <select
                            value={limit}
                            disabled={isLoading}
                            onChange={(e) => setLimit(Number(e.target.value))}
                            className="px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-bold"
                          >
                            {[1, 2, 3, 5, 8, 10].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          disabled={isLoading || isRateLimited}
                          onClick={handleRunReportQuery}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {isRateLimited
                              ? `Esperar (${rateLimitSecondsLeft}s)`
                              : 'Consultar coincidencias'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Controles de Modo 2: Búsqueda asistida por atributos */}
              {mode === 'attributes' && (
                <form
                  onSubmit={handleSubmitAttributes}
                  className="p-4 sm:p-5 rounded-2xl bg-gray-50 border border-gray-200 space-y-4"
                  noValidate
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="ai-tipo-reporte"
                        className="block text-xs font-bold text-gray-800"
                      >
                        Tipo de tu caso *
                      </label>
                      <select
                        id="ai-tipo-reporte"
                        value={tipoReporte}
                        disabled={isLoading}
                        onChange={(e) =>
                          setTipoReporte(e.target.value as AiReportType)
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white font-semibold"
                      >
                        <option value="PERDIDA">
                          Perdí una mascota (buscar ENCONTRADAS)
                        </option>
                        <option value="ENCONTRADA">
                          Encontré una mascota (buscar PERDIDAS)
                        </option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="ai-especie"
                        className="block text-xs font-bold text-gray-800"
                      >
                        Especie *
                      </label>
                      <select
                        id="ai-especie"
                        value={especie}
                        disabled={isLoading}
                        onChange={(e) => setEspecie(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white font-semibold"
                      >
                        <option value="Perro">Perro</option>
                        <option value="Gato">Gato</option>
                        <option value="Otro">Otro</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="ai-limit"
                        className="block text-xs font-bold text-gray-800"
                      >
                        Límite de resultados (1–10)
                      </label>
                      <select
                        id="ai-limit"
                        value={limit}
                        disabled={isLoading}
                        onChange={(e) => setLimit(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white font-semibold"
                      >
                        {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                          <option key={n} value={n}>
                            Hasta {n} {n === 1 ? 'sugerencia' : 'sugerencias'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="ai-color" className="block text-xs font-semibold text-gray-700">
                        Color
                      </label>
                      <input
                        id="ai-color"
                        type="text"
                        value={color}
                        disabled={isLoading}
                        onChange={(e) => setColor(e.target.value)}
                        placeholder="Ej. Café claro"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="ai-raza" className="block text-xs font-semibold text-gray-700">
                        Raza
                      </label>
                      <input
                        id="ai-raza"
                        type="text"
                        value={raza}
                        disabled={isLoading}
                        onChange={(e) => setRaza(e.target.value)}
                        placeholder="Ej. Mestizo"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="ai-tamano" className="block text-xs font-semibold text-gray-700">
                        Tamaño
                      </label>
                      <input
                        id="ai-tamano"
                        type="text"
                        value={tamano}
                        disabled={isLoading}
                        onChange={(e) => setTamano(e.target.value)}
                        placeholder="Pequeño / Mediano / Grande"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="ai-sexo" className="block text-xs font-semibold text-gray-700">
                        Sexo
                      </label>
                      <select
                        id="ai-sexo"
                        value={sexo}
                        disabled={isLoading}
                        onChange={(e) => setSexo(e.target.value as AiPetSex | '')}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
                      >
                        <option value="">No especificado</option>
                        <option value="MACHO">Macho</option>
                        <option value="HEMBRA">Hembra</option>
                        <option value="DESCONOCIDO">Desconocido</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="ai-traits"
                        className="block text-xs font-semibold text-gray-700"
                      >
                        Características distintivas
                      </label>
                      <input
                        id="ai-traits"
                        type="text"
                        value={caracteristicas}
                        disabled={isLoading}
                        onChange={(e) => setCaracteristicas(e.target.value)}
                        placeholder="Ej. Collar rojo, mancha blanca en el pecho..."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="ai-fecha"
                        className="block text-xs font-semibold text-gray-700"
                      >
                        Fecha aproximada del evento
                      </label>
                      <input
                        id="ai-fecha"
                        type="datetime-local"
                        max={maxLocalDateTime}
                        value={fechaEvento}
                        disabled={isLoading}
                        onChange={(e) => setFechaEvento(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
                      />
                    </div>
                  </div>

                  {/* Mapa reutilizado para ubicación */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-gray-800 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Zona de referencia (clic o arrastra el marcador) *</span>
                      </span>
                      <span className="text-[11px] font-mono text-gray-500">
                        Lat {coords[0].toFixed(4)}, Lng {coords[1].toFixed(4)}
                      </span>
                    </div>
                    <div className="rounded-2xl overflow-hidden border border-gray-200 bg-white">
                      <LocationPickerMap
                        position={coords}
                        onChange={setCoords}
                        hasMarker={true}
                        variant={tipoReporte === 'PERDIDA' ? 'lost' : 'found'}
                        className="h-44 w-full"
                      />
                    </div>
                  </div>

                  {/* Descripción */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="ai-descripcion"
                        className="text-xs font-semibold text-gray-700"
                      >
                        Descripción adicional (opcional)
                      </label>
                      <span className="text-[11px] text-gray-500">
                        {descriptionLen}/{AI_MATCH_LIMITS.maxDescriptionLength}
                      </span>
                    </div>
                    <textarea
                      id="ai-descripcion"
                      rows={2}
                      maxLength={AI_MATCH_LIMITS.maxDescriptionLength}
                      value={descripcion}
                      disabled={isLoading}
                      onChange={(e) => setDescripcion(e.target.value)}
                      placeholder="Detalles adicionales de comportamiento, collar o zona..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white resize-y"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isLoading || isRateLimited}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Analizando reportes activos...</span>
                        </>
                      ) : isRateLimited ? (
                        <>
                          <Clock className="w-4 h-4" />
                          <span>Espera {rateLimitSecondsLeft} s</span>
                        </>
                      ) : (
                        <>
                          <Search className="w-4 h-4" />
                          <span>Buscar coincidencias con IA</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Estado de carga */}
              {isLoading && (
                <div className="py-8 text-center text-xs sm:text-sm text-gray-600 flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                  <span>Evaluando reportes activos compatibles en el servidor...</span>
                </div>
              )}

              {/* Resultados reales del backend */}
              {!isLoading && result && (
                <div className="space-y-4">
                  {/* Aviso orientativo de integridad de imagen del reporte origen si aplica */}
                  {result.sourceSummary.imageAnalysis.hasSuspiciousPatterns && (
                    <div
                      className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5"
                      role="alert"
                    >
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          Aviso orientativo sobre imagen del reporte base
                        </p>
                        <p className="mt-0.5">
                          {result.sourceSummary.imageAnalysis.orientativeNotice}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Resumen de evaluación */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 px-1">
                    <span>
                      Candidatos activos evaluados (<strong>{result.sourceSummary.tipoReporteBuscado}</strong>):{' '}
                      <strong>{result.meta.totalCandidatesEvaluated}</strong> · Sugerencias mostradas:{' '}
                      <strong>{result.meta.totalSuggestionsReturned}</strong>
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Radio inicial de referencia: {result.meta.referenceRadiusKm} km
                    </span>
                  </div>

                  {result.suggestions.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-gray-50 border border-dashed border-gray-200 text-center space-y-2">
                      <PawPrint className="w-8 h-8 text-gray-300 mx-auto" />
                      <h3 className="text-sm font-bold text-gray-900">
                        Sin coincidencias sugeridas por el momento
                      </h3>
                      <p className="text-xs text-gray-600 max-w-md mx-auto">
                        Se evaluaron {result.meta.totalCandidatesEvaluated} reportes activos de tipo{' '}
                        <strong>{result.sourceSummary.tipoReporteBuscado}</strong> compatibles en especie ({result.sourceSummary.especie}), sin coincidencias con puntaje positivo según los criterios actuales de ubicación, rasgos y fecha.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {result.suggestions.map((item) => {
                        const matchedLocal = availableReports.find(
                          (r) => r.id === item.reporteId
                        );
                        const photoUrl = item.mascota?.fotos?.[0] || null;
                        const approxCoords = item.ubicacionAproximada?.coordinates;

                        return (
                          <article
                            key={item.reporteId}
                            className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-xs space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row gap-4">
                              {/* Fotografía segura del reporte sugerido */}
                              <div className="w-full sm:w-28 h-28 rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 shrink-0 flex items-center justify-center">
                                {photoUrl ? (
                                  <img
                                    src={photoUrl}
                                    alt={item.mascota?.nombre || item.mascota?.especie || 'Mascota sugerida'}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <PawPrint className="w-8 h-8 text-gray-300" />
                                )}
                              </div>

                              {/* Información principal */}
                              <div className="flex-1 min-w-0 space-y-2">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="text-base font-extrabold text-gray-900">
                                        {item.mascota?.nombre || 'Mascota sin nombre'}
                                      </h4>
                                      <span
                                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                                          item.tipoReporte === 'PERDIDA'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-emerald-100 text-emerald-800'
                                        }`}
                                      >
                                        {item.tipoReporte}
                                      </span>
                                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                                        {item.mascota?.especie || result.sourceSummary.especie}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-indigo-700 font-medium mt-0.5">
                                      {item.orientativeLabel}
                                    </p>
                                  </div>

                                  {/* Afinidad orientativa */}
                                  <div className="text-right shrink-0">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-extrabold">
                                      <Sparkles className="w-3.5 h-3.5" />
                                      <span>{item.similarityPercentage}% afinidad</span>
                                    </span>
                                  </div>
                                </div>

                                {/* Rasgos públicos */}
                                <div className="flex flex-wrap gap-1.5 text-[11px] text-gray-700">
                                  {item.mascota?.raza && (
                                    <span className="px-2 py-0.5 rounded bg-gray-50 border border-gray-200">
                                      Raza: {item.mascota.raza}
                                    </span>
                                  )}
                                  {item.mascota?.color && (
                                    <span className="px-2 py-0.5 rounded bg-gray-50 border border-gray-200">
                                      Color: {item.mascota.color}
                                    </span>
                                  )}
                                  {item.mascota?.tamano && (
                                    <span className="px-2 py-0.5 rounded bg-gray-50 border border-gray-200">
                                      Tamaño: {item.mascota.tamano}
                                    </span>
                                  )}
                                  {item.mascota?.sexo && (
                                    <span className="px-2 py-0.5 rounded bg-gray-50 border border-gray-200">
                                      Sexo: {item.mascota.sexo}
                                    </span>
                                  )}
                                </div>

                                {(item.mascota?.caracteristicasDistintivas || item.descripcion) && (
                                  <p className="text-xs text-gray-600 leading-relaxed">
                                    {item.mascota?.caracteristicasDistintivas || item.descripcion}
                                  </p>
                                )}

                                {/* Distancia, zona aproximada y fecha */}
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
                                  {item.breakdown.distanceKm !== null && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-gray-800">
                                      <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                                      <span>
                                        ~{item.breakdown.distanceKm} km
                                        {item.breakdown.withinInitial3KmRadius
                                          ? ' (dentro del radio inicial de 3 km)'
                                          : ''}
                                      </span>
                                    </span>
                                  )}
                                  {approxCoords && (
                                    <span className="font-mono text-[10px]">
                                      Zona aprox.: {approxCoords[1].toFixed(2)},{' '}
                                      {approxCoords[0].toFixed(2)}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                    {new Date(item.fechaEvento).toLocaleDateString('es-MX')}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Factores coincidentes + desglose */}
                            {item.breakdown.matchedFactors.length > 0 && (
                              <div className="pt-2 border-t border-gray-100 space-y-1.5">
                                <p className="text-[11px] font-bold text-gray-700">
                                  Factores de coincidencia detectados:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {item.breakdown.matchedFactors.map((factor, idx) => (
                                    <span
                                      key={`${factor}-${idx}`}
                                      className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium"
                                    >
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                      <span>{factor}</span>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Advertencia orientativa de imagen en candidato */}
                            {item.imageAnalysis.hasSuspiciousPatterns && (
                              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
                                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                                <span>{item.imageAnalysis.orientativeNotice}</span>
                              </div>
                            )}

                            {/* Acción para abrir ficha si está en los reportes cargados */}
                            <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
                              <span>
                                Desglose orientativo: Rasgos{' '}
                                {Math.round(item.breakdown.traitsScore * 100)}% · Proximidad{' '}
                                {Math.round(item.breakdown.proximityScore * 100)}% · Temporal{' '}
                                {Math.round(item.breakdown.temporalScore * 100)}%
                              </span>
                              {matchedLocal && onSelectMatchedReport && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onSelectMatchedReport(matchedLocal);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-petlink-green-50 hover:bg-petlink-green-100 text-petlink-green-800 border border-petlink-green-200 font-bold text-xs transition-colors"
                                >
                                  <span>Ver ficha del reporte</span>
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
