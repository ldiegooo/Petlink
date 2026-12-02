import { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Heart,
  Home,
  Building,
  CheckCircle2,
  XCircle,
  Zap,
  ShieldCheck,
  Stethoscope,
  Scissors,
  Syringe,
  Phone,
  Mail,
  Globe,
  Users,
  Smile,
  PawPrint,
  TreePine,
  Sparkles,
  Hand,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  AdoptionPet,
  HandlingLevel,
  PetSize,
  PetSex,
  PetSpecies,
  TrainingLevel,
} from '../../types/adoption';
import type { DonationShelterTarget } from '../../types/donation';
import { isValidUuidV4 } from '../../services/donationsService';

interface AdoptionDetailModalProps {
  pet: AdoptionPet | null;
  isOpen: boolean;
  onClose: () => void;
  onApplyForAdoption?: (pet: AdoptionPet) => void;
  onDonateToShelter?: (shelter: DonationShelterTarget) => void;
}

const SPECIES_LABELS: Record<PetSpecies, string> = {
  PERRO: 'Perro',
  GATO: 'Gato',
  OTRO: 'Otro',
};

const SEX_LABELS: Record<PetSex, string> = {
  MACHO: 'Macho',
  HEMBRA: 'Hembra',
};

const SIZE_LABELS: Record<PetSize, string> = {
  PEQUENO: 'Pequeño',
  MEDIANO: 'Mediano',
  GRANDE: 'Grande',
};

const HANDLING_LABELS: Record<HandlingLevel, string> = {
  FACIL: 'Manejo fácil',
  MODERADO: 'Manejo moderado',
  REQUIERE_EXPERIENCIA: 'Requiere experiencia',
};

const TRAINING_LABELS: Record<TrainingLevel, string> = {
  NINGUNO: 'Sin entrenamiento previo',
  BASICO: 'Entrenamiento básico',
  AVANZADO: 'Entrenamiento avanzado',
};

export const AdoptionDetailModal = ({
  pet,
  isOpen,
  onClose,
  onApplyForAdoption,
  onDonateToShelter,
}: AdoptionDetailModalProps) => {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  // Reiniciar galería al cambiar de mascota
  useEffect(() => {
    setActivePhotoIndex(0);
  }, [pet?.id]);

  // Cerrar con tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !pet) return null;

  const photos =
    pet.photoPaths && pet.photoPaths.length > 0
      ? pet.photoPaths
      : pet.imageUrl
      ? [pet.imageUrl]
      : [];
  const currentPhoto = photos[activePhotoIndex] || pet.imageUrl;

  const energyColors = {
    BAJO: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', text: 'Bajo (Tranquilo)' },
    MEDIO: { bg: 'bg-amber-50 text-amber-800 border-amber-200', text: 'Medio (Moderado)' },
    ALTO: { bg: 'bg-rose-50 text-rose-800 border-rose-200', text: 'Alto (Muy activo)' },
  }[pet.energyLevel] || {
    bg: 'bg-gray-50 text-gray-800 border-gray-200',
    text: pet.energyLevel,
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative m-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adoption-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white shadow-md flex items-center justify-center text-gray-700 transition-colors"
          aria-label="Cerrar ficha de adopción"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Hero Image / Gallery & Status */}
        <div className="relative aspect-[16/9] w-full bg-gray-100 shrink-0">
          {currentPhoto && (
            <img
              src={currentPhoto}
              alt={`Fotografía de ${pet.name}`}
              className="w-full h-full object-cover"
            />
          )}

          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Foto anterior"
                onClick={() =>
                  setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Foto siguiente"
                onClick={() => setActivePhotoIndex((prev) => (prev + 1) % photos.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="absolute top-4 left-4 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-semibold backdrop-blur-xs">
                {activePhotoIndex + 1} / {photos.length}
              </div>
            </>
          )}

          <div className="absolute bottom-3 left-4 flex items-center gap-2 flex-wrap">
            <span className="inline-block text-xs font-extrabold px-3 py-1 rounded-md tracking-wider uppercase shadow-md bg-emerald-600 text-white">
              {pet.status === 'DISPONIBLE' ? 'Disponible para adopción' : pet.status}
            </span>
            <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-md bg-black/60 text-white backdrop-blur-xs">
              {pet.shelter?.name || pet.shelterName}
            </span>
          </div>
        </div>

        {/* Miniaturas si existen varias fotografías */}
        {photos.length > 1 && (
          <div className="px-6 pt-3 flex items-center gap-2 overflow-x-auto">
            {photos.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setActivePhotoIndex(idx)}
                className={`w-14 h-10 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                  idx === activePhotoIndex
                    ? 'border-petlink-green-600 scale-105'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={src} alt={`${pet.name} foto ${idx + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 sm:p-7 space-y-6">
          {/* Main Info */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="adoption-modal-title" className="text-3xl font-extrabold text-gray-900">
                {pet.name}
              </h2>
              <span className="text-xs font-bold px-3 py-1 bg-petlink-green-50 text-petlink-green-700 rounded-full border border-petlink-green-200">
                {pet.breed}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600 mt-2 font-medium">
              <span className="px-2.5 py-0.5 bg-gray-100 rounded-lg">
                {SPECIES_LABELS[pet.species]}
              </span>
              <span>·</span>
              <span className="px-2.5 py-0.5 bg-gray-100 rounded-lg">
                {SEX_LABELS[pet.sex]}
              </span>
              <span>·</span>
              <span className="px-2.5 py-0.5 bg-gray-100 rounded-lg">
                {pet.ageDisplay || pet.age}
              </span>
              <span>·</span>
              <span className="px-2.5 py-0.5 bg-gray-100 rounded-lg">
                Tamaño {SIZE_LABELS[pet.size]}
              </span>
            </div>

            <p className="text-sm text-gray-600 mt-3 leading-relaxed">
              {pet.description}
            </p>
          </div>

          {/* 1. Módulo de Conducta, Convivencia y Compatibilidad (RF-07, RNF-05) */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-petlink-green-600" />
              <span>Conducta, Compatibilidad y Vivienda (RF-07)</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {/* Sociabilidad con personas */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
                  pet.goodWithPeople
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                {pet.goodWithPeople ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400 shrink-0" />
                )}
                <span className="flex items-center gap-1">
                  <Smile className="w-3.5 h-3.5 shrink-0" />
                  <span>{pet.goodWithPeople ? 'Sociable con personas' : 'Tímido con extraños'}</span>
                </span>
              </div>

              {/* Convivencia Niños */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
                  pet.goodWithKids
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                {pet.goodWithKids ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400 shrink-0" />
                )}
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>{pet.goodWithKids ? 'Apto con niños' : 'Sin niños pequeños'}</span>
                </span>
              </div>

              {/* Convivencia Perros */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
                  pet.goodWithDogs
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                {pet.goodWithDogs ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400 shrink-0" />
                )}
                <span className="flex items-center gap-1">
                  <PawPrint className="w-3.5 h-3.5 shrink-0" />
                  <span>{pet.goodWithDogs ? 'Sociable con perros' : 'Prefiere ser único'}</span>
                </span>
              </div>

              {/* Convivencia Gatos */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
                  pet.goodWithCats
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                {pet.goodWithCats ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400 shrink-0" />
                )}
                <span className="flex items-center gap-1">
                  <PawPrint className="w-3.5 h-3.5 shrink-0" />
                  <span>{pet.goodWithCats ? 'Convive con gatos' : 'No convive con gatos'}</span>
                </span>
              </div>

              {/* Apto Departamento */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
                  pet.apartmentFriendly
                    ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                <Building className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{pet.apartmentFriendly ? 'Apto departamento' : 'Casa espaciosa'}</span>
              </div>

              {/* Requiere Patio */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
                  pet.yardRequired
                    ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                <TreePine className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{pet.yardRequired ? 'Requiere patio' : 'Patio opcional'}</span>
              </div>

              {/* Nivel de Energía */}
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${energyColors.bg}`}
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>Energía: {energyColors.text}</span>
              </div>

              {/* Nivel de Manipulación (RF-07) */}
              {pet.handlingLevel && (
                <div className="p-2.5 rounded-xl border bg-indigo-50/60 border-indigo-200 text-indigo-900 flex items-center gap-2 text-xs font-medium">
                  <Hand className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>{HANDLING_LABELS[pet.handlingLevel]}</span>
                </div>
              )}

              {/* Nivel de Entrenamiento (RF-07) */}
              {pet.trainingLevel && (
                <div className="p-2.5 rounded-xl border bg-purple-50/60 border-purple-200 text-purple-900 flex items-center gap-2 text-xs font-medium">
                  <GraduationCap className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>{TRAINING_LABELS[pet.trainingLevel]}</span>
                </div>
              )}
            </div>
          </div>

          {/* 2. Antecedentes Médicos Legibles con Iconografía (RF-06, RNF-05) */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-petlink-green-600" />
                <span>Antecedentes Médicos y de Salud (RF-06)</span>
              </h3>
              {pet.medicalRecord?.updatedAt && (
                <span className="text-[11px] text-gray-500 font-medium">
                  Actualizado:{' '}
                  {new Date(pet.medicalRecord.updatedAt).toLocaleDateString('es-MX', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Vacunación */}
              <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200/80 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                  <Syringe className="w-4 h-4 text-emerald-600" />
                  <span>Vacunación</span>
                </div>
                <div className="flex items-center gap-1 text-xs">
                  {pet.medicalRecord?.vaccinated ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Esquema al día
                    </span>
                  ) : (
                    <span className="text-gray-500 flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> En proceso
                    </span>
                  )}
                </div>
                {pet.medicalRecord?.vaccinationDetails && (
                  <p className="text-[11px] text-gray-600 mt-1 leading-relaxed break-words">
                    {pet.medicalRecord.vaccinationDetails}
                  </p>
                )}
              </div>

              {/* Desparasitación */}
              <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200/80 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Desparasitación</span>
                </div>
                <div className="flex items-center gap-1 text-xs">
                  {pet.medicalRecord?.dewormed ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Desparasitado
                    </span>
                  ) : (
                    <span className="text-gray-500 flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Pendiente
                    </span>
                  )}
                </div>
                {pet.medicalRecord?.dewormingDetails && (
                  <p className="text-[11px] text-gray-600 mt-1 leading-relaxed break-words">
                    {pet.medicalRecord.dewormingDetails}
                  </p>
                )}
              </div>

              {/* Esterilización */}
              <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200/80 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                  <Scissors className="w-4 h-4 text-emerald-600" />
                  <span>Esterilización</span>
                </div>
                <div className="flex items-center gap-1 text-xs">
                  {pet.medicalRecord?.sterilized ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Esterilizado
                    </span>
                  ) : (
                    <span className="text-amber-700 font-semibold flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Compromiso de refugio
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-1">
                  {pet.medicalRecord?.sterilized
                    ? 'Cirugía realizada y recuperada.'
                    : 'Se entrega con cita programada.'}
                </p>
              </div>
            </div>

            {/* Condiciones y cuidados especiales */}
            {(pet.medicalRecord?.healthConditions || pet.medicalRecord?.specialCare) && (
              <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-100 text-xs text-blue-950 space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5 text-blue-600" />
                  <span>Observaciones de salud y cuidados:</span>
                </p>
                {pet.medicalRecord.healthConditions && (
                  <p className="text-blue-900">
                    <span className="font-semibold">Estado clínico: </span>
                    {pet.medicalRecord.healthConditions}
                  </p>
                )}
                {pet.medicalRecord.specialCare && (
                  <p className="text-blue-800 text-[11px]">
                    <span className="font-semibold">Cuidados recomendados: </span>
                    {pet.medicalRecord.specialCare}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 3. Refugio Verificado Responsable */}
          <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-100/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white text-petlink-green-700 flex items-center justify-center shadow-xs border border-emerald-200 shrink-0">
                <Home className="w-5 h-5" />
              </div>
              <div className="text-xs">
                <div className="flex items-center gap-1.5 font-bold text-gray-900 flex-wrap">
                  <span>{pet.shelter?.name || pet.shelterName}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 font-extrabold">
                    Refugio Verificado
                  </span>
                </div>
                <p className="text-gray-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{pet.location}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 font-medium">
              {pet.shelter?.contactPhone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3 h-3 text-gray-400" />
                  <span>{pet.shelter.contactPhone}</span>
                </span>
              )}
              {pet.shelter?.contactEmail && (
                <span className="flex items-center gap-1">
                  <Mail className="w-3 h-3 text-gray-400" />
                  <span className="truncate max-w-[160px]">{pet.shelter.contactEmail}</span>
                </span>
              )}
              {pet.shelter?.websiteUrl && (
                <a
                  href={pet.shelter.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-petlink-green-700 hover:underline"
                >
                  <Globe className="w-3 h-3" />
                  <span>Sitio</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Botones de acción fijos al hacer scroll */}
        <div className="sticky bottom-0 z-10 px-6 py-4 border-t border-gray-100 bg-white/95 backdrop-blur-xs flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cerrar ficha
          </button>
          {onDonateToShelter &&
            isValidUuidV4(pet.shelter?.id || pet.shelterId || '') && (
              <button
                type="button"
                onClick={() =>
                  onDonateToShelter({
                    id: pet.shelter?.id || pet.shelterId || '',
                    name: pet.shelter?.name || pet.shelterName,
                    city: pet.shelter?.city,
                    state: pet.shelter?.state,
                  })
                }
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-petlink-green-300 bg-petlink-green-50 hover:bg-petlink-green-100 text-petlink-green-800 font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <Heart className="w-3.5 h-3.5 text-petlink-green-700" />
                <span>Apoyar a este refugio</span>
              </button>
            )}
          {pet.status === 'DISPONIBLE' ? (
            <button
              type="button"
              onClick={() => {
                if (onApplyForAdoption) {
                  onApplyForAdoption(pet);
                }
              }}
              className="w-full sm:w-auto px-7 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-bold text-xs rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              <Heart className="w-4 h-4 fill-white text-white" />
              <span>Adoptar</span>
            </button>
          ) : (
            <span
              title={`No se aceptan nuevas solicitudes mientras la mascota esté en estado ${pet.status}.`}
              className="w-full sm:w-auto px-5 py-2.5 bg-gray-100 text-gray-500 font-semibold text-xs rounded-xl border border-gray-200 text-center"
            >
              No disponible ({pet.status})
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
