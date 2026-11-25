import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  X,
  Upload,
  AlertCircle,
  Stethoscope,
  Sparkles,
  Syringe,
  Scissors,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import {
  PetSpecies,
  PetSex,
  PetSize,
  PetAgeCategory,
  EnergyLevel,
  HandlingLevel,
  TrainingLevel,
  AdoptionPet,
} from '../../types/adoption';
import { publishAdoptionPet } from '../../services/sheltersService';
import { validatePhoto, uploadAdoptionPhoto, removeOwnObjects } from '../../services/photoUploadService';

const HANDLING_LEVEL_OPTIONS: ReadonlyArray<{ value: HandlingLevel; label: string }> = [
  { value: 'FACIL', label: 'Manejo fácil' },
  { value: 'MODERADO', label: 'Manejo moderado' },
  { value: 'REQUIERE_EXPERIENCIA', label: 'Requiere experiencia' },
];

const TRAINING_LEVEL_OPTIONS: ReadonlyArray<{ value: TrainingLevel; label: string }> = [
  { value: 'NINGUNO', label: 'Sin entrenamiento previo' },
  { value: 'BASICO', label: 'Entrenamiento básico' },
  { value: 'AVANZADO', label: 'Entrenamiento avanzado' },
];

interface PublishAdoptionModalProps {
  shelterId: string;
  shelterName: string;
  isOpen: boolean;
  onClose: () => void;
  onPetPublished?: (pet: AdoptionPet) => void;
}

export const PublishAdoptionModal = ({
  shelterId,
  shelterName,
  isOpen,
  onClose,
  onPetPublished,
}: PublishAdoptionModalProps) => {
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<PetSpecies>('PERRO');
  const [breed, setBreed] = useState('Mestizo');
  const [sex, setSex] = useState<PetSex>('MACHO');
  const [size, setSize] = useState<PetSize>('MEDIANO');
  const [ageCategory, setAgeCategory] = useState<PetAgeCategory>('ADULTO');
  const [ageMonths, setAgeMonths] = useState<number>(24);
  const [description, setDescription] = useState('');
  const [energyLevel, setEnergyLevel] = useState<EnergyLevel>('MEDIO');
  const [handlingLevel, setHandlingLevel] = useState<HandlingLevel>('FACIL');
  const [trainingLevel, setTrainingLevel] = useState<TrainingLevel>('BASICO');

  // Convivencia
  const [goodWithKids, setGoodWithKids] = useState(true);
  const [goodWithDogs, setGoodWithDogs] = useState(true);
  const [goodWithCats, setGoodWithCats] = useState(false);
  const [apartmentFriendly, setApartmentFriendly] = useState(true);
  const [yardRequired, setYardRequired] = useState(false);

  // Antecedentes Médicos (RF-06)
  const [vaccinated, setVaccinated] = useState(true);
  const [vaccinationDetails, setVaccinationDetails] = useState('Esquema al corriente');
  const [dewormed, setDewormed] = useState(true);
  const [dewormingDetails, setDewormingDetails] = useState('Desparasitación reciente');
  const [sterilized, setSterilized] = useState(true);
  const [healthConditions, setHealthConditions] = useState('Buen estado general');
  const [specialCare, setSpecialCare] = useState('');

  // Fotografía
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const resetForm = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setName('');
    setSpecies('PERRO');
    setBreed('Mestizo');
    setSex('MACHO');
    setSize('MEDIANO');
    setAgeCategory('ADULTO');
    setAgeMonths(24);
    setDescription('');
    setEnergyLevel('MEDIO');
    setHandlingLevel('FACIL');
    setTrainingLevel('BASICO');
    setGoodWithKids(true);
    setGoodWithDogs(true);
    setGoodWithCats(false);
    setApartmentFriendly(true);
    setYardRequired(false);
    setVaccinated(true);
    setVaccinationDetails('Esquema al corriente');
    setDewormed(true);
    setDewormingDetails('Desparasitación reciente');
    setSterilized(true);
    setHealthConditions('Buen estado general');
    setSpecialCare('');
    setPhotoFile(null);
    setPhotoPreview(null);
    setPhotoError(null);
    setErrorMsg(null);
    setIsSubmitting(false);
    setIsSuccess(false);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  const handlePhotoChange = (file: File | undefined) => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
    setPhotoError(null);
    if (!file) return;

    const invalid = validatePhoto(file);
    if (invalid) {
      setPhotoError(invalid);
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() || !description.trim()) {
      setErrorMsg('Nombre y descripción son requeridos.');
      return;
    }
    if (!photoFile) {
      setErrorMsg('Agrega al menos una fotografía de la mascota.');
      return;
    }

    setIsSubmitting(true);
    let photoPath: string | null = null;
    try {
      // Foto al bucket público adopciones-mascotas/<uid>/ (formato que valida el backend)
      photoPath = await uploadAdoptionPhoto(photoFile);

      const published = await publishAdoptionPet({
        shelterId,
        name: name.trim(),
        species,
        breed: breed.trim() || 'Mestizo',
        sex,
        size,
        ageCategory,
        ageMonths: Number(ageMonths) || 12,
        description: description.trim(),
        photoPaths: [photoPath],
        energyLevel,
        handlingLevel,
        trainingLevel,
        goodWithPeople: true,
        goodWithKids,
        goodWithDogs,
        goodWithCats,
        apartmentFriendly,
        yardRequired,
        medicalRecord: {
          vaccinated,
          vaccinationDetails: vaccinated ? vaccinationDetails.trim() || undefined : undefined,
          dewormed,
          dewormingDetails: dewormed ? dewormingDetails.trim() || undefined : undefined,
          sterilized,
          healthConditions: healthConditions.trim() || undefined,
          specialCare: specialCare.trim() || undefined,
        },
      });

      if (onPetPublished) {
        onPetPublished(published);
      }
      setIsSuccess(true);
    } catch (err: unknown) {
      if (photoPath) await removeOwnObjects([photoPath]);
      const msg = err instanceof Error ? err.message : 'Error al publicar la mascota en adopción.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl relative m-auto my-6"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors"
          aria-label="Cerrar modal"
        >
          <X className="w-4 h-4" />
        </button>

        {isSuccess ? (
          <div className="p-8 text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border-2 border-emerald-200">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl font-bold text-gray-900">
                ¡Mascota Publicada en el Catálogo!
              </h3>
              <p className="text-sm text-gray-600 max-w-md mx-auto leading-relaxed">
                <strong className="text-gray-900">{name}</strong> ha sido añadida con éxito al inventario
                de <strong className="text-gray-900">{shelterName}</strong> y ya es visible en el catálogo público de adopciones.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="w-full sm:w-auto px-8 py-3 bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold rounded-xl transition-colors shadow-sm"
              >
                Volver al panel
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-5 max-h-[85vh] overflow-y-auto">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Publicación de Adopción (RF-04, RB-02)</span>
              </div>
              <h2 className="text-2xl font-bold text-gray-900">
                Publicar Mascota en Adopción
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Refugio emisor: <strong>{shelterName}</strong>. Incluye antecedentes médicos e indicadores de convivencia.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Fotografía de la Mascota */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-900">
                Fotografía principal de la mascota *
              </label>
              {photoPreview ? (
                <div className="relative rounded-2xl overflow-hidden border border-gray-200 aspect-[16/9] max-h-48 bg-gray-100">
                  <img src={photoPreview} alt="Vista previa" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoFile(null);
                      setPhotoPreview(null);
                    }}
                    className="absolute top-2 right-2 bg-gray-900/80 hover:bg-gray-900 text-white p-1.5 rounded-full text-xs"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className="border-2 border-dashed border-gray-300 hover:border-petlink-green-500 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition-colors bg-gray-50/50">
                  <Upload className="w-6 h-6 text-gray-400 mb-1" />
                  <span className="text-xs font-semibold text-gray-700">Subir foto de la mascota</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                  />
                </label>
              )}
              {photoError && <p className="text-[11px] text-red-600 font-medium">{photoError}</p>}
            </div>

            {/* Datos Básicos */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-900">Nombre *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Balto"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-900">Especie *</label>
                <select
                  value={species}
                  onChange={(e) => setSpecies(e.target.value as PetSpecies)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                >
                  <option value="PERRO">Perro</option>
                  <option value="GATO">Gato</option>
                  <option value="OTRO">Otro</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-900">Raza / Tipo</label>
                <input
                  type="text"
                  placeholder="Ej. Mestizo"
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-900">Sexo *</label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as PetSex)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                >
                  <option value="MACHO">Macho</option>
                  <option value="HEMBRA">Hembra</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-900">Tamaño *</label>
                <select
                  value={size}
                  onChange={(e) => setSize(e.target.value as PetSize)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                >
                  <option value="PEQUENO">Pequeño</option>
                  <option value="MEDIANO">Mediano</option>
                  <option value="GRANDE">Grande</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-900">Etapa *</label>
                <select
                  value={ageCategory}
                  onChange={(e) => setAgeCategory(e.target.value as PetAgeCategory)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                >
                  <option value="CACHORRO">Cachorro</option>
                  <option value="JOVEN">Joven</option>
                  <option value="ADULTO">Adulto</option>
                  <option value="SENIOR">Senior</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-900">Meses aprox.</label>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={ageMonths}
                  onChange={(e) => setAgeMonths(Number(e.target.value) || 1)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-900">Energía *</label>
                <select
                  value={energyLevel}
                  onChange={(e) => setEnergyLevel(e.target.value as EnergyLevel)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                >
                  <option value="BAJO">Baja</option>
                  <option value="MEDIO">Media</option>
                  <option value="ALTO">Alta</option>
                </select>
              </div>
            </div>

            {/* Descripción de Historia */}
            <div>
              <label className="text-xs font-bold text-gray-900">Descripción y temperamento *</label>
              <textarea
                rows={2}
                required
                placeholder="Cuenta su personalidad, hábitos y cómo se comporta en el día a día..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1 resize-none"
              />
            </div>

            {/* Indicadores de Convivencia (RF-07) */}
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <label className="text-xs font-bold text-gray-900">
                Compatibilidad de Convivencia (RF-07)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-900">Nivel de manejo *</label>
                  <select
                    value={handlingLevel}
                    onChange={(e) => setHandlingLevel(e.target.value as HandlingLevel)}
                    className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                  >
                    {HANDLING_LEVEL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-900">Nivel de entrenamiento *</label>
                  <select
                    value={trainingLevel}
                    onChange={(e) => setTrainingLevel(e.target.value as TrainingLevel)}
                    className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none mt-1"
                  >
                    {TRAINING_LEVEL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={goodWithKids}
                    onChange={(e) => setGoodWithKids(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <span>Apto con niños</span>
                </label>

                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={goodWithDogs}
                    onChange={(e) => setGoodWithDogs(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <span>Sociable con perros</span>
                </label>

                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={goodWithCats}
                    onChange={(e) => setGoodWithCats(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <span>Convive con gatos</span>
                </label>

                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={apartmentFriendly}
                    onChange={(e) => setApartmentFriendly(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <span>Apto para depa</span>
                </label>

                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={yardRequired}
                    onChange={(e) => setYardRequired(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <span>Requiere patio</span>
                </label>
              </div>
            </div>

            {/* Antecedentes Médicos (RF-06) */}
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <label className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-petlink-green-600" />
                <span>Antecedentes Médicos (RF-06)</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vaccinated}
                    onChange={(e) => setVaccinated(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <Syringe className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Vacunas al día</span>
                </label>

                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dewormed}
                    onChange={(e) => setDewormed(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Desparasitado</span>
                </label>

                <label className="flex items-center gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sterilized}
                    onChange={(e) => setSterilized(e.target.checked)}
                    className="rounded text-petlink-green-600 focus:ring-petlink-green-500"
                  />
                  <Scissors className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Esterilizado</span>
                </label>
              </div>

              {(vaccinated || dewormed) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {vaccinated && (
                    <input
                      type="text"
                      placeholder="Detalle de vacunas aplicadas"
                      value={vaccinationDetails}
                      onChange={(e) => setVaccinationDetails(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                    />
                  )}
                  {dewormed && (
                    <input
                      type="text"
                      placeholder="Detalle de desparasitación"
                      value={dewormingDetails}
                      onChange={(e) => setDewormingDetails(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                    />
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <input
                  type="text"
                  placeholder="Condiciones de salud (ej. Sano, control dental)"
                  value={healthConditions}
                  onChange={(e) => setHealthConditions(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Cuidados especiales (ej. Dieta balanceada)"
                  value={specialCare}
                  onChange={(e) => setSpecialCare(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Botones de acción */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm disabled:opacity-60 flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    <span>Guardando...</span>
                  </>
                ) : (
                  <span>Publicar en adopción</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
