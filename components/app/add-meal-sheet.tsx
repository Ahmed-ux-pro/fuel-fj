'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Camera, ImageIcon, PenLine, X } from 'lucide-react'
import type { MealId } from '@/lib/nutrition'
import type { CustomMeal } from '@/lib/storage'
import { NumberField, Segmented } from '@/components/fitness/controls'
import { cn } from '@/lib/utils'

type Num = number | ''

const SLOTS: { value: MealId; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'snack', label: 'Snack' },
  { value: 'dinner', label: 'Dinner' },
]

async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = url
    await img.decode()
    const scale = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image canvas is unavailable')
    context.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.72)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function AddMealSheet({
  slot: initialSlot,
  existing,
  onClose,
  onSave,
}: {
  slot: MealId
  existing?: CustomMeal
  onClose: () => void
  onSave: (meal: CustomMeal) => void
}) {
  const titleId = useId()
  const [step, setStep] = useState<'choose' | 'form'>(existing || initialSlot ? 'form' : 'choose')
  const [photo, setPhoto] = useState<string | undefined>(existing?.photo)
  const [loadingPhoto, setLoadingPhoto] = useState(false)
  const [name, setName] = useState(existing?.name ?? '')
  const [slot, setSlot] = useState<MealId>(existing?.slot ?? initialSlot)
  const [kcal, setKcal] = useState<Num>(existing?.kcal ?? '')
  const [protein, setProtein] = useState<Num>(existing?.protein ?? '')
  const [carbs, setCarbs] = useState<Num>(existing?.carbs ?? '')
  const [fat, setFat] = useState<Num>(existing?.fat ?? '')
  const [quantity, setQuantity] = useState<Num>(existing?.quantity ?? 1)
  const [servingSize, setServingSize] = useState(existing?.servingSize ?? 'serving')
  const [error, setError] = useState('')
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const firstButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    firstButtonRef.current?.focus()
    document.body.style.overflow = 'hidden'

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([tabindex="-1"]), input:not([tabindex="-1"]), select, textarea, a[href]',
        ),
      ).filter((el) => !el.hasAttribute('disabled'))
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [onClose])

  const n = (v: Num) => (typeof v === 'number' && v > 0 ? v : 0)
  const estimatedKcal = Math.round(n(protein) * 4 + n(carbs) * 4 + n(fat) * 9)
  const finalKcal = n(kcal) || estimatedKcal

  async function handleFile(file: File | undefined) {
    if (!file) return
    setLoadingPhoto(true)
    try {
      setPhoto(await compressImage(file))
      setStep('form')
    } catch {
      setError('That photo could not be read. Try another one.')
    } finally {
      setLoadingPhoto(false)
    }
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Give this food a name.')
    if (finalKcal <= 0 || finalKcal > 5000) return setError('Enter calories (or macros) between 1 and 5,000 kcal per serving.')
    if (typeof quantity !== 'number' || quantity <= 0 || quantity > 20) return setError('Quantity must be greater than 0 and no more than 20 servings.')
    if (!servingSize.trim()) return setError('Enter a serving size, such as 100 g or 1 cup.')
    onSave({
      id: existing?.id ?? crypto.randomUUID(),
      name: name.trim().slice(0, 60),
      slot,
      kcal: Math.round(finalKcal),
      protein: Math.round(n(protein)),
      carbs: Math.round(n(carbs)),
      fat: Math.round(n(fat)),
      quantity,
      servingSize: servingSize.trim().slice(0, 40),
      photo,
      loggedAt: existing?.loggedAt ?? new Date().toISOString(),
    })
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-foreground/50 animate-in fade-in"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-y-auto rounded-t-3xl bg-card px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-3 animate-sheet-up"
      >
        <span className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-xl font-semibold text-foreground">
            {existing ? 'Edit food' : step === 'choose' ? 'Add food' : 'Food details'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full bg-secondary text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Close</span>
          </button>
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            handleFile(file)
          }}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            handleFile(file)
          }}
        />

        {step === 'choose' ? (
          <div className="flex flex-col gap-3">
            <SourceButton
              ref={firstButtonRef}
              icon={Camera}
              title="Take a photo"
              hint="Use your camera"
              onClick={() => cameraRef.current?.click()}
              primary
            />
            <SourceButton icon={ImageIcon} title="Choose from gallery" hint="Pick an existing photo" onClick={() => galleryRef.current?.click()} />
            <SourceButton icon={PenLine} title="Enter manually" hint="Type the name and numbers" onClick={() => setStep('form')} />
            {loadingPhoto && <p className="text-center text-sm text-muted-foreground">Loading photo…</p>}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={save} className="flex flex-col gap-4" noValidate>
            {photo ? (
              <div className="relative overflow-hidden rounded-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
                <img src={photo || '/placeholder.svg'} alt="Your meal" className="aspect-[4/3] w-full object-cover" />
                <div className="absolute bottom-2 right-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => galleryRef.current?.click()}
                    className="rounded-full bg-card px-3 py-1.5 text-xs font-medium text-foreground"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhoto(undefined)}
                    className="rounded-full bg-card px-3 py-1.5 text-xs font-medium text-foreground"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  className="flex h-11 items-center justify-center gap-2 rounded-full bg-secondary text-sm font-medium text-foreground"
                >
                  <Camera className="size-4" aria-hidden="true" />
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="flex h-11 items-center justify-center gap-2 rounded-full bg-secondary text-sm font-medium text-foreground"
                >
                  <ImageIcon className="size-4" aria-hidden="true" />
                  Gallery
                </button>
              </div>
            )}

            <TextField label="Food name" value={name} onChange={setName} placeholder="e.g. Grilled chicken" />
            <Segmented legend="Which meal?" name="slot" value={slot} onChange={setSlot} options={SLOTS} columns="grid-cols-2" />
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
              <NumberField label="Quantity" value={quantity} onChange={setQuantity} min={0.01} max={20} step={0.25} />
              <TextField label="Serving size" value={servingSize} onChange={setServingSize} placeholder="e.g. 100 g" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Protein" unit="g" value={protein} onChange={setProtein} min={0} max={400} />
              <NumberField label="Carbs" unit="g" value={carbs} onChange={setCarbs} min={0} max={800} />
              <NumberField label="Fat" unit="g" value={fat} onChange={setFat} min={0} max={300} />
              <NumberField label="Calories" unit="kcal" value={kcal} onChange={setKcal} min={0} max={5000} />
            </div>
            {!n(kcal) && estimatedKcal > 0 && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {`Calories estimated from macros: ${estimatedKcal} kcal (4 kcal per g protein and carbs, 9 per g fat).`}
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="h-12 rounded-full bg-primary font-medium text-primary-foreground transition-transform active:scale-[0.98]"
            >
              {existing ? 'Save food changes' : finalKcal > 0 ? `Log food · ${Math.round(finalKcal * (typeof quantity === 'number' ? quantity : 1))} kcal` : 'Log food'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

function SourceButton({
  ref,
  icon: Icon,
  title,
  hint,
  onClick,
  primary,
}: {
  ref?: React.Ref<HTMLButtonElement>
  icon: typeof Camera
  title: string
  hint: string
  onClick: () => void
  primary?: boolean
}) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-4 rounded-2xl p-4 text-left transition-transform active:scale-[0.98]',
        primary ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground',
      )}
    >
      <span
        className={cn('flex size-11 shrink-0 items-center justify-center rounded-full', primary ? 'bg-primary-foreground/15' : 'bg-card')}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="flex flex-col">
        <span className="font-medium">{title}</span>
        <span className={cn('text-sm', primary ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{hint}</span>
      </span>
    </button>
  )
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={id}
        value={value}
        maxLength={60}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="rounded-lg border border-input bg-card px-3 py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
      />
    </div>
  )
}
